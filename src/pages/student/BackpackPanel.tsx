import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ACCESSORIES, levelOf } from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import leaf from '../../features/landing/art/leaf.svg'
import { accessoryArt } from '../../features/landing/art/accessories'
import { DashboardIcon } from './DashboardIcon'
import {
  goods,
  type Currency,
  type Goods,
  type ShopAction,
} from '../../features/game/shop'

export function Price({
  currency,
  amount,
}: {
  currency: Currency
  amount: number
}) {
  return (
    <span className="lobby-price">
      <DashboardIcon name={currency === 'gold' ? 'coin' : 'gem'} />
      {amount.toLocaleString('en-US')}
      <span className="sr-only"> {currency}</span>
    </span>
  )
}

export function ItemIcon({ id }: { id: Goods['id'] }) {
  return id === 'leaf' ? <img src={leaf} alt="" /> : <DashboardIcon name={id} />
}

function Accessories() {
  const { profile, dashboard, busy, toggleEquip } = useGame()
  const items =
    dashboard?.inventory ??
    ACCESSORIES.map((item) => ({
      ...item,
      owned: levelOf(profile.exp) >= item.level,
      equipped: Boolean(profile.eq[item.key]),
    }))
  if (!items.length) return null
  return (
    <section aria-label="Avatar accessories" className="lobby-accessories">
      <h3>Avatar accessories</h3>
      {items.map((item) => (
        <div className="lobby-row" key={item.key}>
          <span className="lobby-gear" data-item={item.key}>
            <img src={accessoryArt[item.key]} alt="" />
          </span>
          <div>
            <b>{item.name}</b>
            <small>
              {item.owned ? 'Unlocked' : 'Unlocks at level ' + item.level}
            </small>
          </div>
          {item.owned ? (
            <button
              className="lobby-button lobby-buy"
              type="button"
              aria-pressed={item.equipped}
              disabled={busy}
              onClick={() => toggleEquip(item.key)}
            >
              {item.equipped ? 'Equipped' : 'Equip'}
            </button>
          ) : (
            <span className="lobby-price">
              <DashboardIcon name="lock" /> Locked
            </span>
          )}
        </div>
      ))}
    </section>
  )
}

export function BackpackPanel({ shop }: { shop: boolean }) {
  const { dashboard, shopAction, busy } = useGame()
  const bag = dashboard?.bag
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const items = goods.filter((item) => shop || bag?.[item.id])
  async function change(action: ShopAction, success: string) {
    setMessage('')
    setError('')
    try {
      await shopAction(action)
      setMessage(success)
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Could not update your inventory.',
      )
    }
  }
  return (
    <>
      {shop && (
        <>
          <div className="lobby-shop-banner" aria-hidden="true" />
          {bag && (
            <div className="lobby-funds">
              <Price currency="gold" amount={bag.gold} />
              <Price currency="gems" amount={bag.gems} />
            </div>
          )}
        </>
      )}
      {bag && items.length === 0 && <p>Your backpack is empty.</p>}
      {items.map((item) => {
        const owned = bag?.[item.id] ?? 0
        const sold = item.id === 'blade' && owned > 0
        return (
          <div className="lobby-row" key={item.id}>
            <ItemIcon id={item.id} />
            <div>
              <b>{item.name}</b>
              <small>
                {item.effect}
                {shop && ' Owned · ' + owned}
              </small>
            </div>
            {shop ? (
              <button
                type="button"
                className="lobby-button lobby-buy"
                aria-label={
                  sold
                    ? 'Azure blade owned'
                    : 'Buy ' +
                      item.name +
                      ' for ' +
                      item.price +
                      ' ' +
                      item.currency
                }
                disabled={
                  busy || !bag || sold || bag[item.currency] < item.price
                }
                onClick={() => {
                  void change(item.id, item.name + ' added to inventory.')
                }}
              >
                {sold ? (
                  'Owned'
                ) : (
                  <Price currency={item.currency} amount={item.price} />
                )}
              </button>
            ) : item.id === 'blade' ? (
              <button
                type="button"
                className="lobby-button lobby-buy"
                aria-pressed={bag?.equipped}
                disabled={busy}
                onClick={() =>
                  void change(
                    bag?.equipped ? 'unequip' : 'equip',
                    bag?.equipped
                      ? 'Azure blade unequipped.'
                      : 'Azure blade equipped.',
                  )
                }
              >
                {bag?.equipped ? 'Unequip' : 'Equip'}
              </button>
            ) : (
              <b>× {owned}</b>
            )}
          </div>
        )
      })}
      {error && <p role="alert">{error}</p>}
      {!bag && (
        <small role="status">
          {dashboard
            ? 'The Village shop needs the latest database update.'
            : 'Sign in to access the Village shop.'}
        </small>
      )}
      {bag && (message || shop) && (
        <small role="status">
          {message ||
            'Earn 250 gold for each first clear and 30 extra gems for each first boss clear.'}
        </small>
      )}
      {shop ? (
        <Link to="/inventory" replace className="lobby-button">
          View inventory
        </Link>
      ) : (
        <>
          <Link to="/shop" replace className="lobby-button">
            Visit shop
          </Link>
          <Accessories />
          <Link to="/settings" className="lobby-button">
            Profile picture settings
          </Link>
        </>
      )}
    </>
  )
}
