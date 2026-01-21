class WrappedCrawlQuery {
    #crawlQuery = null;

    constructor(crawlQuery, log = null) {
        this.#crawlQuery = crawlQuery;
        this.pageUrl = crawlQuery.next_page_url || crawlQuery.url;
        this.counter = crawlQuery.next_page_url ? crawlQuery.num_results : 0;

        if (log) {
            this.log = log;
            this.log(JSON.stringify({
                next_page_url: crawlQuery.next_page_url,
                url: crawlQuery.url,
                num_results: crawlQuery.num_results
            }));
        }
    }

    update = async (pageUrl, num_results) => {
        if (this.log) { this.log(`[${this.update.name}] [${pageUrl}] [${num_results}]` + JSON.stringify(this));}
        this.crawlQuery.next_page_url = pageUrl;
        this.crawlQuery.num_results = num_results ? num_results : this.counter;
        await this.crawlQuery.save();
    }

    save = async () => {
        if (this.log) { this.log(`[${this.save.name}]` + JSON.stringify(this));}
        await this.crawlQuery.save();
    }

    getSite = async () => {
        return await this.crawlQuery.getSite();
    }

    get next_page_url() { return this.crawlQuery.next_page_url; }
    set next_page_url(url) { this.crawlQuery.next_page_url = url; }

    get num_results() { return this.counter; }
    set num_results(num) { this.counter = num; }
    
    get retries() { return this.crawlQuery.retries; }
    set retries(retries) { this.crawlQuery.retries = retries; }

    get url() { return this.crawlQuery.url; }
    set url(url) { this.crawlQuery.url = url; }

    get crawlQuery() { return this.#crawlQuery; }
}

module.exports = WrappedCrawlQuery;