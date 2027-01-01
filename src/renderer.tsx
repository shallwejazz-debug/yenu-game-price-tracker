import { jsxRenderer } from 'hono/jsx-renderer'

export const renderer = jsxRenderer(
  ({ children, title, description, ogUrl, ogImage }) => {
    // 기본값(홈/목록 등 title을 안 넘긴 페이지용)
    const pageTitle = title || '여누딜 - 게임가격트래커'
    const pageDesc =
      description ||
      'PS5, 닌텐도 스위치, Xbox, PC 게임 최저가를 한눈에 비교하는 게임가격트래커'
    const pageUrl = ogUrl || 'https://yeonudeal.com'
    const pageImage =
      ogImage || 'https://yeonudeal.com/static/og-image.png'

    return (
      <html lang="ko">
        <head>
          <meta charset="UTF-8" />

          <meta
            name="viewport"
            content="width=device-width, initial-scale=1.0"
          />

          <title>{pageTitle}</title>
          <meta name="description" content={pageDesc} />

          {/* 정규 URL */}
          <link rel="canonical" href={pageUrl} />

          {/* Open Graph */}
          <meta property="og:type" content="website" />
          <meta property="og:site_name" content="여누딜" />
          <meta property="og:title" content={pageTitle} />
          <meta property="og:description" content={pageDesc} />
          <meta property="og:url" content={pageUrl} />
          <meta property="og:image" content={pageImage} />
          <meta property="og:image:width" content="1200" />
          <meta property="og:image:height" content="633" />

          <meta name="twitter:card" content="summary_large_image" />
          <meta name="twitter:title" content={pageTitle} />
          <meta name="twitter:image" content={pageImage} />

          <link
            rel="icon"
            type="image/svg+xml"
            href="/static/brand/yeonudeal-symbol.svg"
          />

          <link
            href="/static/style.css?v=20270102-freeze-v1"
            rel="stylesheet"
          />
        </head>

        <body>
          <nav class="global-nav" aria-label="주요 메뉴">
            <div class="global-nav-inner">
              <a
                href="/"
                class="global-brand"
                aria-label="여누딜 홈"
                title="홈으로 이동"
              >
                <img
                  src="/static/brand/yeonudeal-logo-horizontal-on-dark.svg"
                  alt="여누딜"
                  class="global-brand-logo"
                  width="160"
                  height="40"
                />
              </a>

              <div class="global-nav-links">
                <a href="/games" class="global-nav-link">
                  게임 찾기
                </a>

                <a
                  href="/games/deals"
                  class="global-nav-link"
                >
                  특가
                </a>
              </div>
            </div>
          </nav>

          <div class="freeze-notice" role="note">
            <strong>가격 갱신이 중단되었습니다.</strong>{' '}
            표시된 가격은 2026년 7월 31일 기준이며, 현재 판매가와
            다를 수 있습니다.
          </div>

          {children}

          <footer class="site-footer">
            <p>
              ※ 가격은 수집 시점의 판매가이며, 쿠폰·카드 할인·배송비
              등에 따라 실제 결제 금액이 달라질 수 있습니다.
            </p>

            <p>
              ※ 이 사이트는 쿠팡 파트너스 등 제휴 마케팅을 통해
              일정액의 수수료를 제공받을 수 있습니다. 게임 이미지와
              상표의 권리는 각 권리자에게 있습니다.
            </p>
          </footer>

          <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
          <script src="/static/app.js?v=20270102-freeze-v1"></script>
        </body>
      </html>
    )
  }
)
