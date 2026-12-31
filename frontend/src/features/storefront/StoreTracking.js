import Script from "next/script";

// The seller's Facebook Pixel and Google Analytics (Pro / Business; the backend only
// sends IDs when the plan allows them). Only IDs are ever used, never seller code:
// the backend checks their format and we check again here before building the tags.
const PIXEL_ID = /^\d{10,20}$/;
const GA_ID = /^G-[A-Z0-9]{4,15}$/;

export function StoreTracking({ tracking }) {
	const pixel = PIXEL_ID.test(tracking?.metaPixelId ?? "") ? tracking.metaPixelId : null;
	const ga = GA_ID.test(tracking?.gaMeasurementId ?? "") ? tracking.gaMeasurementId : null;
	if (!pixel && !ga) return null;
	return (
		<>
			{pixel && (
				<Script id="sf-meta-pixel" strategy="afterInteractive">
					{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(pixel)});fbq('track','PageView');`}
				</Script>
			)}
			{ga && (
				<>
					<Script id="sf-ga-lib" src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
					<Script id="sf-ga" strategy="afterInteractive">
						{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(ga)});`}
					</Script>
				</>
			)}
		</>
	);
}
