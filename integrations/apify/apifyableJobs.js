const ApifyableJobs = Object.freeze({
  CrawlQuery: 'CrawlQuery',
  ListingOptout: 'ListingOptout',
  OptoutVerification: 'OptoutVerification',
});

const ApifyableTypes = Object.freeze(new Map([
  ['crawl_query', ApifyableJobs.CrawlQuery],
  ['listing_optout', ApifyableJobs.ListingOptout],
  ['optout_verification', ApifyableJobs.OptoutVerification],
]));

module.exports = { ApifyableJobs, ApifyableTypes };

