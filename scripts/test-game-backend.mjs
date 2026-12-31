import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { migrateTestDb } from './game-test-db.mjs'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'

test('dashboard backend: migrations, access control, enrollment, scoring and rewards', async () => {
  const db = new PGlite({ extensions: { pgcrypto } })
  try {
    await migrateTestDb(db)
    const ids = {
      teacher: '00000000-0000-0000-0000-000000000001',
      alice: '00000000-0000-0000-0000-000000000002',
      bob: '00000000-0000-0000-0000-000000000003',
      outsider: '00000000-0000-0000-0000-000000000004',
      chapter: '10000000-0000-0000-0000-000000000001',
      chapter2: '10000000-0000-0000-0000-000000000002',
      line: '20000000-0000-0000-0000-000000000001',
      quest: '30000000-0000-0000-0000-000000000001',
      boss: '30000000-0000-0000-0000-000000000002',
    }
    for (const name of ['teacher', 'alice', 'bob', 'outsider']) {
      await db.query(
        `INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES($1,$2,$3)`,
        [
          ids[name],
          name + '@aup.edu.ph',
          JSON.stringify({ display_name: name }),
        ],
      )
    }
    await db.query(
      `UPDATE public.profiles SET role='quest_master' WHERE id=$1`,
      [ids.teacher],
    )
    await db.query(
      `INSERT INTO public.campaigns(id,title,owner_id,is_published) VALUES($1,'Science',$2,true)`,
      [ids.chapter, ids.teacher],
    )
    await db.query(
      `INSERT INTO public.chapters(id,campaign_id,title,is_published) VALUES($1,$1,'Matter',true),($2,$1,'Other chapter',true)`,
      [ids.chapter, ids.chapter2],
    )
    await db.query(
      `INSERT INTO public.questlines(id,chapter_id,title) VALUES($1,$2,'Matter trail')`,
      [ids.line, ids.chapter],
    )
    await db.query(
      `INSERT INTO public.quests(id,questline_id,title,quest_type,sort_order,is_boss,xp_value,is_published)
      VALUES($1,$3,'Meet the Matter','multiple_choice',1,false,7.5,true),($2,$3,'Matter Boss','multiple_choice',2,true,25,true)`,
      [ids.quest, ids.boss, ids.line],
    )
    for (const quest of [ids.quest, ids.boss]) {
      for (let i = 0; i < 3; i++) {
        const question = (
          await db.query(
            `INSERT INTO public.questions(quest_id,prompt,choices,sort_order) VALUES($1,$2,'["Solid","Liquid","Gas"]',$3) RETURNING id`,
            [quest, 'Choose Liquid ' + i, i],
          )
        ).rows[0].id
        await db.query(
          `INSERT INTO public.question_answer_keys(question_id,answer_key) VALUES($1,'{"answer":"Liquid"}')`,
          [question],
        )
      }
    }
    async function as(name) {
      await db.exec('RESET ROLE')
      await db.query(`SELECT set_config('request.jwt.claim.sub',$1,false)`, [
        ids[name] ?? '',
      ])
      await db.exec('SET ROLE ' + (name ? 'authenticated' : 'anon'))
    }
    async function rpc(
      name,
      args = [],
      placeholders = args.map((_, i) => '$' + (i + 1)).join(','),
    ) {
      return (
        await db.query(`SELECT public.${name}(${placeholders}) value`, args)
      ).rows[0].value
    }
    await as(null)
    await assert.rejects(rpc('game_dashboard'), /permission denied/)
    await assert.rejects(rpc('game_shop', ['potion', 0]), /permission denied/)
    await as('teacher')
    await assert.rejects(rpc('game_shop', ['potion', 0]), /student account/)
    assert.equal((await rpc('game_teacher_chapters')).length, 2)
    const code = await rpc('game_chapter_code', [ids.chapter])
    assert.equal(code.length, 10)
    await as('alice')
    let dashboard = await rpc('game_dashboard')
    assert.equal(dashboard.name, 'alice')
    const bag = async () => (await rpc('game_dashboard')).bag
    const initial = dashboard.bag
    const shop = async (item) =>
      (await rpc('game_shop', [item, (await bag()).version])).bag
    assert.equal(initial.version, 0)
    await assert.rejects(
      db.exec('UPDATE private.village_bags SET gold=9999'),
      /permission denied/,
    )
    await assert.rejects(shop('equip'), /Purchase/)
    await assert.rejects(shop('invalid'), /Unknown/)
    assert.deepEqual(initial, {
      gold: 0,
      gems: 0,
      potion: 0,
      leaf: 0,
      blade: 0,
      equipped: false,
      version: 0,
    })
    await assert.rejects(shop('potion'), /Not enough gold/)
    await assert.rejects(shop('blade'), /Not enough gems/)
    assert.equal(dashboard.chapters.length, 0)
    assert.equal(dashboard.inventory.filter((x) => x.owned).length, 1)
    await assert.rejects(rpc('game_join_chapter', ['INVALID']), /invalid/)
    await assert.rejects(rpc('game_chapter_code', [ids.chapter]), /teacher/)
    await assert.rejects(rpc('game_teacher_chapters'), /Quest Master/)
    await assert.rejects(
      rpc('game_start_quest', [ids.quest]),
      /Join this chapter/,
    )
    dashboard = await rpc('game_join_chapter', [' ' + code.toLowerCase() + ' '])
    assert.equal(dashboard.chapterId, ids.chapter)
    assert.equal(dashboard.quests[0].status, 'now')
    assert.equal(dashboard.quests[1].status, 'lock')
    await assert.rejects(rpc('game_start_quest', [ids.boss]), /prerequisite/)
    await assert.rejects(rpc('game_dashboard', [ids.chapter2]), /not enrolled/)
    await assert.rejects(rpc('game_equip', ['cape']), /Unlock/)
    await rpc('game_settings', ['dark', true])
    assert.equal((await rpc('game_dashboard')).mute, true)
    let run = await rpc('game_start_quest', [ids.quest])
    assert(
      run.qs.every((x) => x.a === -1),
      'Future answer keys must not be sent to the browser',
    )
    assert.equal(
      (await rpc('game_start_quest', [ids.quest])).sessionId,
      run.sessionId,
      'Start retry must resume, not consume attempts',
    )
    assert.equal(
      (await rpc('game_dashboard')).play.sessionId,
      run.sessionId,
      'Refresh must recover active run',
    )
    await assert.rejects(
      rpc('game_action', [run.sessionId, run.version, 'next']),
      /Answer/,
    )
    await assert.rejects(
      rpc('game_action', [run.sessionId, run.version, 'pick', '"shield"']),
      /earned/,
    )
    await as('bob')
    await rpc('game_dashboard')
    await assert.rejects(
      rpc('game_action', [run.sessionId, run.version, 'answer', '1']),
      /not found/,
    )
    await as('alice')
    let action = async (name, value = null) => {
      run = await rpc('game_action', [
        run.sessionId,
        run.version,
        name,
        JSON.stringify(value),
      ])
      return run
    }
    const firstVersion = run.version
    await action('answer', 1)
    assert.equal(run.qs[0].a, 1)
    assert.equal(run.qs[1].a, -1)
    const retry = await rpc('game_action', [
      run.sessionId,
      firstVersion,
      'answer',
      '0',
    ])
    assert.equal(retry.version, run.version)
    assert.equal(retry.h, 3)
    await action('next')
    await action('answer', 1)
    assert.equal(run.pick, true)
    await action('pick', 'shield')
    await action('next')
    await action('use')
    await action('answer', 0)
    assert.equal(run.h, 3, 'Shield should prevent exactly one heart loss')
    await action('next')
    assert.equal(
      run.result.win,
      false,
      'Two of three is below the configured 70% passing score',
    )
    assert.equal((await rpc('game_dashboard')).exp, 0)
    async function clear(quest) {
      run = await rpc('game_start_quest', [quest])
      for (let i = 0; i < run.qs.length; i++) {
        await action('answer', 1)
        if (run.pick) await action('pick', 'heal')
        await action('next')
      }
      return run
    }
    assert.deepEqual(await bag(), initial)
    await clear(ids.quest)
    assert.equal(run.result.gain, 7.5)
    assert.equal(run.result.gold, 250)
    assert.equal(run.result.gems, 0)
    const firstClear = await bag()
    assert.equal(firstClear.gold, initial.gold + 250)
    dashboard = await rpc('game_dashboard')
    assert.equal(dashboard.quests[1].status, 'now')
    await clear(ids.quest)
    assert.equal(run.result.gain, 0, 'Replay must never grant duplicate EXP')
    assert.deepEqual(await bag(), firstClear, 'Replay must not award currency')
    assert.equal((await rpc('game_dashboard')).chapterXp, 7.5)
    await assert.rejects(rpc('game_start_quest', [ids.quest]), /No attempts/)
    await clear(ids.boss)
    assert.equal(run.maxHearts, 3)
    assert.equal(run.result.gems, 30)
    assert.equal((await bag()).gems, firstClear.gems + 30)
    const earned = await bag()
    assert.equal(earned.gold, 500)
    const bought = await shop('potion')
    assert.equal(bought.potion, 1)
    assert.equal(bought.gold, 420)
    await assert.rejects(
      rpc('game_shop', ['potion', earned.version]),
      /Inventory changed/,
    )
    assert.deepEqual(await bag(), bought)
    const leaves = await shop('leaf')
    assert.equal(leaves.leaf, 1)
    assert.equal(leaves.gold, bought.gold - 30)
    await assert.rejects(shop('blade'), /Not enough gems/)
    // Simulate a returning student with another four first boss clears.
    await db.exec('RESET ROLE')
    await db.query(
      'UPDATE private.village_bags SET gems=150 WHERE student_id=$1',
      [ids.alice],
    )
    await as('alice')
    const blade = await shop('blade')
    assert.equal(blade.gems, 0)
    await assert.rejects(shop('blade'), /already own/)
    await shop('equip')
    assert.equal((await bag()).equipped, true)
    await as('bob')
    assert.deepEqual(await bag(), initial)
    await as('alice')
    run = await rpc('game_start_quest', [ids.boss])
    assert.equal(run.h, 4)
    await shop('unequip')
    assert.equal((await rpc('game_dashboard')).play.maxHearts, 4)
    await assert.rejects(action('item', 'potion'), /full/)
    await assert.rejects(action('item', 'blade'), /Unknown/)
    await action('answer', 0)
    await assert.rejects(action('item', 'potion'), /before answering/)
    await action('next')
    assert.equal(run.h, 3)
    const itemVersion = run.version
    await action('item', 'potion')
    assert.equal(run.h, 4)
    const retryItem = await rpc('game_action', [
      run.sessionId,
      itemVersion,
      'item',
      '"potion"',
    ])
    assert.equal(retryItem.version, run.version)
    assert.equal((await bag()).potion, initial.potion)
    await action('item', 'leaf')
    assert.equal(run.hint, true)
    assert.equal(run.hiddenOptions.length, 1)
    assert(!run.hiddenOptions.includes(1))
    assert.equal(run.qs[1].a, -1)
    await assert.rejects(action('item', 'leaf'), /already active/)
    assert.equal((await bag()).leaf, initial.leaf)
    await action('leave')
    run = await rpc('game_start_quest', [ids.boss])
    assert.equal(run.h, 3)
    await assert.rejects(action('item', 'leaf'), /no more/)
    const beforeReplay = await bag()
    await clear(ids.boss)
    assert.equal(run.result.win, true)
    assert.equal(run.result.gold, 0)
    assert.equal(run.result.gems, 0)
    assert.deepEqual(
      await bag(),
      beforeReplay,
      'Boss replays cannot grant gems or gold',
    )
    dashboard = await rpc('game_dashboard')
    assert.equal(dashboard.exp, 32.5)
    assert.equal(dashboard.inventory.filter((x) => x.owned).length, 2)
    assert.equal(dashboard.leaderboard.find((x) => x.you).rank, 1)
    await rpc('game_equip', ['gl'])
    assert(
      (await rpc('game_dashboard')).inventory.find((x) => x.key === 'gl')
        .equipped,
    )
    await assert.rejects(
      db.query(
        `UPDATE public.student_levels SET cumulative_xp=9999 WHERE student_id=$1`,
        [ids.alice],
      ),
      /permission denied/,
    )
    await assert.rejects(
      rpc('submit_quest_attempt', [ids.quest, '[]']),
      /permission denied/,
    )
    await as('bob')
    dashboard = await rpc('game_join_chapter', [code])
    assert.equal(dashboard.exp, 0)
    assert.equal(dashboard.quests[0].status, 'now')
    assert.equal(dashboard.inventory.filter((x) => x.owned).length, 1)
    assert.equal(dashboard.leaderboard.find((x) => x.you).rank, 2)
    await as('outsider')
    dashboard = await rpc('game_dashboard')
    assert.equal(dashboard.leaderboard.length, 0)
    assert.equal(
      dashboard.overall.length,
      1,
      'Students must not see unrelated schools/classes',
    )
    await as('teacher')
    const secondCode = await rpc('game_chapter_code', [ids.chapter2])
    await as('alice')
    dashboard = await rpc('game_join_chapter', [secondCode])
    assert.equal(dashboard.chapterId, ids.chapter2)
    assert.equal(dashboard.quests.length, 0)
    dashboard = await rpc('game_dashboard', [ids.chapter])
    assert.equal(dashboard.chapterId, ids.chapter)
    assert.equal(
      dashboard.chapterXp,
      32.5,
      'Changing chapters must preserve each chapter’s progress',
    )
    assert.equal(
      dashboard.exp,
      32.5,
      'Cumulative EXP must survive chapter changes',
    )
    await as('bob')
    run = await rpc('game_start_quest', [ids.quest])
    await db.exec('RESET ROLE')
    await db.query(
      `UPDATE private.game_runs SET state=state||jsonb_build_object('deadline',now()-interval '1 second') WHERE id=$1`,
      [run.sessionId],
    )
    await as('bob')
    const expired = await rpc('game_action', [
      run.sessionId,
      run.version,
      'answer',
      '1',
    ])
    assert.equal(expired.end, true)
    assert.equal(expired.result.gain, 0, 'An expired quest must not grant EXP')
    run = await rpc('game_start_quest', [ids.quest])
    await db.exec('RESET ROLE')
    await db.query(
      `UPDATE public.chapter_enrollments SET is_active=false WHERE student_id=$1`,
      [ids.bob],
    )
    await as('bob')
    await assert.rejects(
      rpc('game_action', [run.sessionId, run.version, 'answer', '1']),
      /no longer available/,
    )
    const abandoned = await rpc('game_action', [
      run.sessionId,
      run.version,
      'leave',
    ])
    assert.equal(
      abandoned.end,
      true,
      'A revoked enrollment must still allow leaving the active quest',
    )
    assert.equal(abandoned.result.gain, 0)
    await db.exec('RESET ROLE')
    const sample = readFileSync(
      new URL('../supabase/seed_matter_example.sql', import.meta.url),
      'utf8',
    )
    await db.exec(sample)
    await db.exec(sample)
    assert.equal(
      (
        await db.query(
          `SELECT count(*)::integer count FROM public.quests WHERE questline_id='c0000000-0000-0000-0000-000000000003'`,
        )
      ).rows[0].count,
      11,
    )
    console.log(
      'Verified enrollment, answer secrecy, idempotency, attempts, prerequisites, rewards, inventory, rankings and account isolation.',
    )
  } finally {
    await db.close()
  }
})
