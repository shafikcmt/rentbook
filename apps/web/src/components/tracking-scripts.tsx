import Script from 'next/script';
import type { PublicSettings } from '@/lib/settings';

/**
 * Loads GTM, GA4 / Google Ads, Meta Pixel, Microsoft Clarity and TikTok Pixel
 * from the IDs set in Admin → Settings. IDs are pattern-checked before they get here.
 * Tip: if GA4 is configured inside GTM, leave the GA4 field empty to avoid double counting.
 */
export function TrackingScripts({ s }: { s: PublicSettings }) {
  if (s.tracking_enabled === '0') return null;
  const gtagId = s.ga4_id ?? s.google_ads_id;
  const config = JSON.stringify({
    ga4: s.ga4_id,
    ads: s.google_ads_id,
    adsLead: s.google_ads_lead_label,
    fb: s.fb_pixel_id,
    tt: s.tiktok_pixel_id,
  });

  return (
    <>
      <script
        id="rb-init"
        dangerouslySetInnerHTML={{
          __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;window.__rbTrack=${config};`,
        }}
      />
      {s.gtm_id ? (
        <Script id="gtm" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${s.gtm_id}');`}
        </Script>
      ) : null}
      {gtagId ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${gtagId}`}
            strategy="afterInteractive"
          />
          <Script id="gtag-config" strategy="afterInteractive">
            {`gtag('js',new Date());${s.ga4_id ? `gtag('config','${s.ga4_id}',{send_page_view:true});` : ''}${s.google_ads_id ? `gtag('config','${s.google_ads_id}');` : ''}`}
          </Script>
        </>
      ) : null}
      {s.fb_pixel_id ? (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${s.fb_pixel_id}');fbq('track','PageView');`}
        </Script>
      ) : null}
      {s.clarity_id ? (
        <Script id="clarity" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${s.clarity_id}");`}
        </Script>
      ) : null}
      {s.tiktok_pixel_id ? (
        <Script id="tiktok" strategy="afterInteractive">
          {`!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.load=function(e){var n="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{};var o=document.createElement("script");o.type="text/javascript",o.async=!0,o.src=n+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load('${s.tiktok_pixel_id}');ttq.page()}(window,document,'ttq');`}
        </Script>
      ) : null}
    </>
  );
}

export function GtmNoScript({ s }: { s: PublicSettings }) {
  if (s.tracking_enabled === '0' || !s.gtm_id) return null;
  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${s.gtm_id}`}
        height="0"
        width="0"
        style={{ display: 'none', visibility: 'hidden' }}
        title="gtm"
      />
    </noscript>
  );
}
