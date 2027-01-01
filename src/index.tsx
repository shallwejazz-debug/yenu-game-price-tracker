// =============================================================
// 메인 앱 엔트리포인트
// src/index.tsx
//   - 각 라우트 그룹 연결
//   - 리다이렉터 패턴(/go/:priceId) 으로 어필리에이트 변조 방지
// [2026-07-08] SEO: /sitemap.xml, /robots.txt 라우트 추가 (구글 색인 유도)
// =============================================================

import { Hono } from 'hono'
import { renderer } from './renderer'
import type { Bindings, Price } from './types'
import admin from './routes/admin'
import watcherAdmin from './routes/watcher-admin'
import preorderAdmin from './routes/preorder-admin'
import games from './routes/games'
import api from './routes/api'
import home from './routes/home'
import { getAllSettings } from './db'

const SITE_URL = 'https://yeonudeal.com'

const app = new Hono<{ Bindings: Bindings }>()

// HTML 페이지에는 공통 레이아웃(renderer) 적용
app.use(renderer)

// ---------- robots.txt ----------
// 크롤러 허용 + 관리자/리다이렉터/API 경로 차단 + sitemap 위치 안내
app.get('/robots.txt', (c) => {
  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /go/',
    'Disallow: /api/',
    '',
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
  ].join('\n')

  return c.body(body, 200, {
    'Content-Type': 'text/plain; charset=utf-8',
  })
})


// Google Search Console 소유권 확인용
app.get('/google8f207302de894f94.html', (c) => {
  return c.body('google-site-verification: google8f207302de894f94.html', 200, {
    'Content-Type': 'text/html; charset=utf-8',
  })
})

// 네이버 서치어드바이저 소유권 확인용
app.get('/naver1030d509d7426f4b64ec79baf14c9da5.html', (c) => {
  return c.body('naver-site-verification: naver1030d509d7426f4b64ec79baf14c9da5.html', 200, {
    'Content-Type': 'text/html; charset=utf-8',
  })
})


// ---------- sitemap.xml ----------
// 플랫폼 목록 + 특가 + 모든 게임 상세(/games/:id/:platform)
// 게임별 반복 조회를 제거하고 editions를 한 번만 조회하여 시간 초과 방지
app.get('/sitemap.xml', async (c) => {
  const host = SITE_URL
  const urls: Array<{ loc: string; priority: string }> = []

  urls.push({
  loc: `${host}/`,
  priority: '1.0',
})

  // 플랫폼별 목록 페이지
  for (const platform of ['pc', 'ps5', 'ps4', 'xbox', 'switch', 'switch2']) {
    urls.push({
      loc: `${host}/games?platform=${platform}`,
      priority: '0.9',
    })
  }

  // 특가 페이지
  urls.push({
    loc: `${host}/games/deals`,
    priority: '0.8',
  })

  // 게임 상세 페이지
  // 기존처럼 게임마다 editions를 조회하지 않고 한 번에 모두 가져옴
  try {
    const { results } = await c.env.DB.prepare(`
	SELECT DISTINCT
	  e.game_id,
	  e.platform
	FROM editions e
	INNER JOIN games g
	  ON g.id = e.game_id
	WHERE g.publish_status = 'PUBLISHED'
  AND (
    g.release_date IS NULL
    OR DATE(g.release_date) <= DATE('now', '+9 hours')
  )
	ORDER BY
	  e.game_id,
	  e.platform
    `).all<{ game_id: number; platform: string }>()

    for (const edition of results ?? []) {
      urls.push({
        loc: `${host}/games/${edition.game_id}/${edition.platform}`,
        priority: '0.7',
      })
    }
  } catch (error) {
    console.error('sitemap DB query failed:', error)
    // DB 조회에 실패해도 목록·특가 페이지 사이트맵은 반환
  }

  const body =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls
      .map(
        (u) =>
          `  <url><loc>${u.loc.replace(/&/g, '&amp;')}</loc><priority>${u.priority}</priority></url>`
      )
      .join('\n') +
    `\n</urlset>\n`

  return c.body(body, 200, {
    'Content-Type': 'application/xml; charset=utf-8',
    'Cache-Control': 'public, max-age=3600',
  })
})


// ---------- 라우트 그룹 연결 ----------
app.route('/', home)
app.route('/admin/api/watcher', watcherAdmin)
app.route('/admin/api/preorders', preorderAdmin)
app.route('/admin', admin)
app.route('/games', games)
app.route('/api', api)

// ---------- 리다이렉터 (어필리에이트 보안 패턴) ----------
// /go/:priceId 로 접속 → 서버에서 원본 URL + 어필리에이트 ID 결합 후 302 리다이렉트
// 클라이언트는 최종 어필리에이트 링크를 직접 조작할 수 없음
// 자신을 봇이라고 밝히는 요청은 제휴 링크로 넘기지 않는다(가짜 클릭 방지).
// (?<!cu): CUBOT 휴대폰을 봇으로 오인하지 않도록 제외
const KNOWN_BOT_RE =
  /(?<!cu)bot|crawl|spider|slurp|yeti\/|facebookexternalhit|kakaotalk-scrap|headless|curl\/|wget\/|python|scrapy|go-http-client|axios\/|node-fetch/i

app.get('/go/:priceId', async (c) => {
  c.header('X-Robots-Tag', 'noindex, nofollow')
  c.header('Cache-Control', 'no-store')

  const userAgent = c.req.header('User-Agent') ?? ''
  if (
    c.req.raw.method === 'HEAD' ||
    !userAgent.trim() ||
    KNOWN_BOT_RE.test(userAgent)
  ) {
    return c.text('자동 접속은 구매 링크를 이용할 수 없습니다.', 403)
  }

  const priceId = Number(c.req.param('priceId'))
  if (Number.isNaN(priceId)) return c.text('잘못된 요청', 400)

  const price = await c.env.DB.prepare(`
    SELECT p.*

    FROM prices p

    INNER JOIN editions e
      ON e.id = p.edition_id

    INNER JOIN games g
      ON g.id = e.game_id

    WHERE
      p.id = ?
      AND p.stock_status <> 'SOLD_OUT'
      AND (
        g.release_date IS NULL
        OR DATE(g.release_date) <=
          DATE('now', '+9 hours')
      )

    LIMIT 1
  `)
    .bind(priceId)
    .first<Price>()

  if (!price || !price.product_url) {
    return c.text('상품 링크를 찾을 수 없습니다.', 404)
  }

  // 어필리에이트 ID 결합
  // 우선순위: 환경변수(secret) > D1 settings(관리자 콘솔 입력) > 없으면 원본 그대로
  // 코드에 하드코딩 금지, 클라이언트 변조 방지(서버에서만 결합)
  let settings: Record<string, string> = {}
  try {
    settings = await getAllSettings(c.env.DB)
  } catch {
    // settings 테이블이 아직 없거나 조회 실패 → env만 사용
  }
  const target = appendAffiliate(price.source, price.product_url, c.env as any, settings)
  return c.redirect(target, 302)
})

// 소스별 어필리에이트 링크 생성 로직
// - 쿠팡: 상품 URL에 파트너스 태그(lptag) 결합
// - G마켓/옥션: 링크프라이스 딥링크(lpweb.kr)로 래핑
function appendAffiliate(
  source: string,
  url: string,
  env: Record<string, string>,
  settings: Record<string, string> = {}
): string {
  const pick = (envKey: string, settingKey: string) =>
    env[envKey] || settings[settingKey] || ''

  // ── 링크프라이스 설정 ──
  const LINKPRICE_DOMAIN = 'lpweb.kr'
  // 링크프라이스 퍼블리셔 ID (a 값). env(secret) 우선, 없으면 DB settings.
  const lpId = pick('LINKPRICE_ID', 'linkprice_id')
  // source(내부 몰코드) → 링크프라이스 m 값
  const LINKPRICE_M: Record<string, string> = {
    gmarket: 'gmarket',
    auction: 'auction',
    '11st': '11st',
    yes24: 'yes24',
    lotteon: 'lotteon',
    hmall: 'hmall',
    himart: 'himart',
    woori: 'woori', // 롯데홈쇼핑
    // 11번가 승인 후 실제 m 값 확인해서 추가 (예: '11st': '11st')
  }

  try {
    // 1) 링크프라이스 대상 몰이면 딥링크로 래핑
    if (LINKPRICE_M[source] && lpId) {
      const m = LINKPRICE_M[source]
      // 딥링크가 인식하도록 원본 상품 URL을 표준 상품 페이지 형식으로 정규화
      const cleanUrl = normalizeMallUrl(source, url)
      const tu = encodeURIComponent(cleanUrl)
      return `https://${LINKPRICE_DOMAIN}/click.php?m=${m}&a=${lpId}&l=9999&l_cd1=3&l_cd2=0&tu=${tu}`
    }

    // 2) 쿠팡은 상품 URL에 파트너스 태그 결합
    if (source === 'coupang') {
      const id = pick('COUPANG_PARTNERS_ID', 'coupang_partners_id')
      if (id) {
        const u = new URL(url)
        u.searchParams.set('lptag', id)
        return u.toString()
      }
    }

    // 3) 그 외(제휴 없는 몰, 디지털 등)는 원본 그대로
    return url
  } catch {
    return url
  }
}

// 몰별 원본 URL을 링크프라이스 딥링크가 인식하는 표준 상품 URL로 변환
// - G마켓: link.gmarket.co.kr/gate/pcs?item-no=XXX → item.gmarket.co.kr/Item?goodscode=XXX
// - 옥션: gate/게이트 형식이면 itempage3.auction.co.kr/DetailView.aspx?itemno=XXX 로
// (이미 표준 상품 URL이면 그대로 반환)
function normalizeMallUrl(source: string, url: string): string {
  try {
    if (source === 'gmarket') {
      // 이미 정상 상품 URL이면 그대로
      if (/item\.gmarket\.co\.kr\/Item/i.test(url)) return url
      // gate 링크 등에서 상품번호 추출 (item-no 또는 goodscode)
      const m = url.match(/[?&]item-no=(\d+)/i) || url.match(/goodscode=(\d+)/i)
      if (m) return `https://item.gmarket.co.kr/Item?goodscode=${m[1]}`
      return url
    }
    if (source === 'auction') {
      // 이미 정상 상품 URL이면 그대로
      if (/itempage\d*\.auction\.co\.kr\/DetailView/i.test(url)) return url
      // gate 링크 등에서 상품번호 추출 (itemno / item-no)
      const m = url.match(/itemno=(\w+)/i) || url.match(/[?&]item-?no=(\w+)/i)
      if (m) return `https://itempage3.auction.co.kr/DetailView.aspx?itemno=${m[1]}`
      return url
    }
    return url
  } catch {
    return url
  }
}

// ---------- 헬스체크 ----------
app.get('/health', (c) => c.json({ ok: true, service: 'game-price-tracker' }))

export default app
