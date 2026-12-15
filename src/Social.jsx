import {faXTwitter, faInstagram, faYoutube, faTiktok} from '@fortawesome/free-brands-svg-icons'
import {accounts} from './data'
import './social.css'

const icons = {X: faXTwitter, Douyin: faTiktok, TikTok: faTiktok, Instagram: faInstagram, YouTube: faYoutube}

function Account({account}) {
  const {network, handle, url} = account
  const [w, h, , , path] = icons[network].icon
  const label = `${network} @${handle}`
  return <a
    className={network !== 'X' ? 'app-link' : account === accounts[0] ? 'pill' : 'second'}
    href={url}
    data-magnetic
    data-network={network}
    target="_blank"
    rel="noreferrer"
    aria-label={label}
    title={label}
  >
    <svg width="21" height="21" viewBox={`0 0 ${w} ${h}`} aria-hidden="true"><path fill="currentColor" d={path}/></svg>
    {network === 'X' && '@' + handle + ' ↗'}
  </a>
}

export default function Social() {
  return <div className="social">
    {accounts.filter(a => a.network === 'X').map(a => <Account key={a.url} account={a}/>)}
    <div className="platforms">
      {accounts.filter(a => a.network !== 'X').map(a => <Account key={a.url} account={a}/>)}
    </div>
  </div>
}
