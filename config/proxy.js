const PROXY_HOST = (process.env.PROXY_HOST || 'crawler-proxy.abine.com');
const LUMINATI_BROWSER_PROXY = PROXY_HOST + ':24000';
const LUMINATI_GOOGLE_PROXY = PROXY_HOST + ':24101';
const LUMINATI_UNBLOCKER_PROXY = PROXY_HOST + ':24102';
const LUMINATI_DATACENTER_PROXY = PROXY_HOST + ':24103';

if (!process.env.BROWSER_PROXY_CREDS) {
  // backward compatibility
  process.env.BROWSER_PROXY_CREDS = LUMINATI_BROWSER_PROXY;
}

if (!process.env.CURL_PROXY_CREDS) {
  process.env.CURL_PROXY_CREDS = LUMINATI_UNBLOCKER_PROXY;
}

if (!process.env.CURL_LOW_COST_PROXY_CREDS) {
  process.env.CURL_LOW_COST_PROXY_CREDS = LUMINATI_DATACENTER_PROXY;
}

if (!process.env.GOOGLE_PROXY_CREDS) {
  process.env.GOOGLE_PROXY_CREDS = LUMINATI_GOOGLE_PROXY;
}

module.exports = {
  LUMINATI_BROWSER_PROXY: LUMINATI_BROWSER_PROXY,
  LUMINATI_GOOGLE_PROXY: LUMINATI_GOOGLE_PROXY,
  LUMINATI_UNBLOCKER_PROXY: LUMINATI_UNBLOCKER_PROXY,
  LUMINATI_DATACENTER_PROXY: LUMINATI_DATACENTER_PROXY,
  PROXY_BYPASS: "gstatic.com,ampproject.org,googleapis.com,googlesyndication.com,jquery.com,googletagmanager.com,bootstrapcdn.com,fontawesome.com,youtube.com,fbcdn.net,mozilla.net,mozilla.com,extremereach.io,connatix.com,licdn.com,2mdn.net,facebook.net,pinimg.com,abine.com,twitter.com,bing.com,digicert.com,doubleclick.net,yahoo.com,pubmatic.com,unpkg.com,ironvest.com,amazonaws.com,cdn.jsdelivr.net,cdn.ml-static.com,clarity.ms,abine.com,joindeleteme.com,userway.org,louassist.com,spokeoaffiliates.com,ml-static.com,google-analytics.com,ytimg.com,tiktok.com,doubleclick.net,criteo.net,spcdn.socialcatfish.com,mktgcdn.com"
};
