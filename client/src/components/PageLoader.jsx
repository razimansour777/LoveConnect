// The loading indicator shown while a page waits for its data.
import { COMMON_TEXTS } from '../config/common.js'

export default function PageLoader() {
  return (
    <div className="page-loader" role="status">
      <span className="heart">♥</span>
      <span>{COMMON_TEXTS.loading}</span>
    </div>
  )
}
