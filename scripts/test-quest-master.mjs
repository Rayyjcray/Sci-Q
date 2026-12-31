import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { migrateTestDb } from './game-test-db.mjs'

test('Quest Master drafts, publication, gameplay, roster and chapter isolation', async () => {
  const db = new PGlite({ extensions: { pgcrypto } })
  try {
    await migrateTestDb(db)
    const teacher = randomUUID(),
      coTeacher = randomUUID(),
      outsider = randomUUID(),
      student = randomUUID(),
      peer = randomUUID(),
      admin = randomUUID()
    const campaign = randomUUID(),
      chapter = randomUUID(),
      other = randomUUID(),
      unpublished = randomUUID()
    for (const [id, name, role] of [
      [teacher, 'Teacher', 'quest_master'],
      [coTeacher, 'Partner', 'quest_master'],
      [outsider, 'Other', 'quest_master'],
      [student, 'Alex', 'student'],
      [peer, 'Sam', 'student'],
      [admin, 'Admin', 'super_admin'],
    ]) {
      await db.query(
        'insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)',
        [id, name + '@aup.edu.ph', JSON.stringify({ display_name: name })],
      )
      await db.query('update public.profiles set role=$1 where id=$2', [
        role,
        id,
      ])
    }
    await db.query(
      "insert into public.campaigns(id,title,owner_id,is_published) values($1,'Science',$2,true)",
      [campaign, teacher],
    )
    await db.query(
      'insert into public.campaign_teachers(campaign_id,teacher_id) values($1,$2)',
      [campaign, coTeacher],
    )
    await db.query(
      "insert into public.chapters(id,campaign_id,title,is_published) values($1,$4,'Space',true),($2,$4,'Motion',true),($3,$4,'Earth',false)",
      [chapter, other, unpublished, campaign],
    )
    async function as(id) {
      await db.exec('RESET ROLE')
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
        id ?? '',
      ])
      await db.exec(id ? 'SET ROLE authenticated' : 'SET ROLE anon')
    }
    async function call(fn, ...args) {
      return (
        await db.query(
          'SELECT public.' +
            fn +
            '(' +
            args.map((_, i) => '$' + (i + 1)).join(',') +
            ') result',
          args,
        )
      ).rows[0].result
    }
    const roster = (id = chapter) => call('game_teacher_roster', id)
    const library = (id = chapter) => call('game_teacher_quests', id)
    const id = randomUUID()
    const question = {
      prompt: 'Which is a star?',
      choices: ['Earth', 'Sun', 'Moon'],
      correct: 1,
      answer: '',
      explanation: 'A star produces light.',
    }
    const content = {
      title: 'Our solar system',
      type: 'multiple_choice',
      difficulty: 2,
      maxAttempts: 4,
      timeLimit: 300,
      feedback: true,
      boss: false,
      npc: 'Wisp',
      questions: [question],
    }
    const save = (
      data,
      publish = true,
      questId = id,
      revision = 0,
      target = chapter,
    ) =>
      call(
        'game_save_quest',
        target,
        questId,
        revision,
        JSON.stringify(data),
        publish,
      )
    for (const user of [null, student, outsider]) {
      await as(user)
      const denied = user ? /assigned/ : /permission denied/
      await assert.rejects(roster(), denied)
      await assert.rejects(library(), denied)
      await assert.rejects(save(content), denied)
    }
    await as(student)
    await assert.rejects(
      call('game_create_chapter', randomUUID(), 'Space', null, 'Grade 7'),
      /Quest Master/,
    )
    await as(outsider)
    assert.deepEqual(await call('game_teacher_chapters'), [])
    await assert.rejects(
      call('game_create_chapter', randomUUID(), 'Space', campaign, ''),
      /you own/,
    )
    const first = await call(
      'game_create_chapter',
      randomUUID(),
      'Space',
      null,
      'Grade 7',
    )
    const [own] = await call('game_teacher_chapters')
    assert.equal(own.id, first)
    assert(own.published && own.owned)
    assert.equal(own.campaign, 'Grade 7')
    await call(
      'game_create_chapter',
      randomUUID(),
      'Physics',
      own.campaignId,
      '',
    )
    assert.equal((await call('game_teacher_chapters')).length, 2)
    await save(content, true, randomUUID(), 0, first)
    const newCode = await call('game_chapter_code', first)
    await as(peer)
    assert.equal(
      (await call('game_join_chapter', newCode)).quests[0].title,
      content.title,
    )
    await as(teacher)
    await assert.rejects(roster(first), /assigned/)
    assert.deepEqual(await roster(), { total: 0, students: [] })
    const code = await call('game_chapter_code', chapter)
    assert.equal(
      await save(
        { ...content, questions: [{ ...question, prompt: '' }] },
        false,
      ),
      1,
    )
    assert.equal(await save(content, false, id, 1), 2)
    await assert.rejects(save(content, true, id, 1), /Draft changed/)
    assert.deepEqual((await library()).drafts, [{ id, revision: 2, content }])
    await as(coTeacher)
    assert.equal((await library()).drafts.length, 0)
    await assert.rejects(save(content, true, id, 2), /Draft changed/)
    await as(student)
    const joined = await call('game_join_chapter', code)
    assert.equal(joined.quests.length, 0)
    await assert.rejects(
      db.exec('SELECT * FROM private.quest_drafts'),
      /permission denied/,
    )
    await assert.rejects(
      db.exec('SELECT * FROM public.question_answer_keys'),
      /permission denied/,
    )
    await as(peer)
    await call('game_join_chapter', code)
    await as(teacher)
    await assert.rejects(
      save(content, true, randomUUID(), 0, unpublished),
      /campaign and chapter/,
    )
    await as(coTeacher)
    await assert.rejects(call('game_publish_chapter', unpublished), /owner/)
    await as(teacher)
    await call('game_publish_chapter', unpublished)
    assert.equal(
      (await call('game_teacher_chapters')).find((c) => c.id === unpublished)
        .published,
      true,
    )
    for (const invalid of [
      { type: 'drawing_submit' },
      { questions: [] },
      { maxAttempts: 0 },
      { difficulty: 4 },
      { timeLimit: -1 },
      { npc: 'Unknown' },
      ...[
        { prompt: '  ' },
        { choices: ['Sun', ' sun '] },
        { correct: -1 },
        { correct: 3 },
        { answer: '', choices: ['', 'Sun'] },
      ].map((patch) => ({ questions: [question, { ...question, ...patch }] })),
    ])
      await assert.rejects(
        save({ ...content, ...invalid }, true, id, 2),
        /quest|question|settings|NPC/i,
      )
    assert.equal((await library()).published.length, 0)
    assert.equal((await library()).drafts[0].revision, 2)
    assert.equal(await save(content, true, id, 2), 3)
    await assert.rejects(save(content, true, id, 2), /already exists/)
    const boss = randomUUID()
    const binary = {
      ...content,
      title: 'Final challenge',
      type: 'true_false',
      feedback: false,
      boss: true,
      timeLimit: 0,
      questions: [{ ...question, prompt: 'The sun is a star.', correct: 0 }],
    }
    await save(binary, true, boss)
    await assert.rejects(save(binary, true, randomUUID()), /one boss/)
    const written = randomUUID()
    await as(coTeacher)
    await save(
      {
        ...content,
        title: 'Another star',
        type: 'short_answer',
        questions: [
          {
            ...question,
            prompt: 'Name the brightest star at night.',
            answer: 'Sirius',
          },
        ],
      },
      true,
      written,
    )
    const list = await library()
    assert.deepEqual(
      list.published.map((q) => q.id),
      [id, written, boss],
    )
    await as(teacher)
    assert.equal((await library()).drafts.length, 0)
    await as(student)
    const dashboard = await call('game_dashboard')
    assert.equal(dashboard.quests.length, 3)
    assert.equal(dashboard.quests[0].maxAttempts, 4)
    assert.equal(dashboard.quests[1].status, 'lock')
    async function play(quest, answer, correct) {
      let run = await call('game_start_quest', quest)
      assert.equal(run.npc, 'Wisp')
      assert.equal(!!run.deadline, quest !== boss)
      assert.equal(run.qs[0].f, '')
      assert(!JSON.stringify(run).includes('Sirius'))
      if (quest === id) {
        await as(teacher)
        const pending = await roster()
        assert.equal(pending.students[0].started, true)
        if (!correct) assert.equal(pending.students[0].score, null)
        assert.equal(pending.students[1].started, false)
        await as(student)
      }
      run = await call(
        'game_action',
        run.sessionId,
        run.version,
        'answer',
        JSON.stringify(answer),
      )
      assert.equal(run.ok, correct)
      assert.equal(run.qs[0].f, quest === boss ? '' : question.explanation)
      if (quest === boss) {
        assert.equal(run.qs[0].a, -1)
        assert.equal(run.feedback, false)
      }
      run = await call('game_action', run.sessionId, run.version, 'next')
      assert.equal(run.result.win, correct)
    }
    await play(id, 0, false)
    await as(teacher)
    assert.equal((await roster()).students[0].score, 0)
    await as(student)
    await play(id, 1, true)
    await play(written, ' sirius ', true)
    await play(boss, 0, true)
    await as(admin)
    const result = await roster()
    assert.equal(result.total, 3)
    assert.deepEqual(
      result.students.map((s) => [s.name, s.cleared, s.score]),
      [
        ['Alex', 3, 75],
        ['Sam', 0, null],
      ],
    )
    assert.deepEqual(await roster(other), { total: 0, students: [] })
    await db.exec('RESET ROLE')
    await db.query(
      'update public.chapter_enrollments set is_active=false where student_id=$1',
      [peer],
    )
    await db.query('delete from public.campaign_teachers where teacher_id=$1', [
      coTeacher,
    ])
    await as(coTeacher)
    await assert.rejects(roster(), /assigned/)
    await as(teacher)
    assert.equal((await roster()).students.length, 1)
    for (let i = 2; i < 10; i++) await save(content, true, randomUUID())
    await assert.rejects(save(content, true, randomUUID()), /10 regular/)
  } finally {
    await db.close()
  }
})
