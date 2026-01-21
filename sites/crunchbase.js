const BaseSite = require("./base_site");
const _ = require("lodash");
const { sleep } = require("../lib/utils");
const logger = require("../lib/logger");
const crypto = require("crypto");

class Crunchbase extends BaseSite {
  is_browser_required(operation, job = null) {
    if (operation == "scrape") {
      return true;
    }
    return super.is_browser_required(operation, job);
  }

  preferred_pool(operation) {
    return "playwright";
  }

  async scrape(job, browser) {
    let idx = 1;
    const page = await browser.newPage(this.proxy);
    let listings = [];
    try {
      listings = await this.scrape_json_data(page, job.url, idx);
      idx += listings.length;
    } finally {
      await this.db.crawl_listings.saveListings(job, listings);
    }
    job.num_results = idx - 1;
    await job.save();
    job.crawl.num_results = await this.db.crawl_listings.count({ where: { crawl_id: job.crawl_id } });
    await job.crawl.save();
  }

  async scrape_json_data(page, listing_url, idx) {
    let query;
    let full_name = this.get_field_from_query_string(listing_url, "full_name");
    query = full_name;
    let employer = this.get_field_from_query_string(listing_url, "employer");
    if (employer) {
      query = query + " " + employer;
    }
    const response = await page.goto(
      `https://www.crunchbase.com/v4/data/autocompletes?query=${query}&collection_ids=people&limit=25&source=topSearch`,
    );
    const json_data = await response.text();
    let listings = [];
    let data;
    try {
      data = JSON.parse(json_data);
    } catch (e) {}
    if (data && data.entities) {
      try {
        for (const result of data.entities) {
          let permalink = result.identifier.permalink;
          let name = result.identifier.value;
          let profileUrl = "https://www.crunchbase.com/person/" + permalink;
          let id = crypto.createHash("sha1").update(profileUrl).digest("hex");
          let address;
          let employers = [];
          await sleep(5);
          const detail_response = await page.goto(
            `https://www.crunchbase.com/v4/data/entities/people/${permalink}?layout_mode=view_v2`,
          );
          let json_data = await detail_response.text();
          let numRetries = 0;
          while (json_data.includes("Please verify you are a human") && numRetries < 3) {
            const json_response = await page.goto(
              `https://www.crunchbase.com/v4/data/entities/people/${permalink}?layout_mode=view_v2`,
            );
            json_data = await json_response.text();
            if (!json_data.includes("Please verify you are a human")) {
              break;
            } else {
              numRetries++;
              await sleep(10);
            }
          }
          let detail_data;
          try {
            detail_data = JSON.parse(json_data);
          } catch (e) {}
          if (detail_data) {
            let state;
            let city;
            let location_arry = [];
            try {
              location_arry = detail_data.cards.overview_fields.location_identifiers;
            } catch (e) {}
            if (location_arry && location_arry.length > 0) {
              for (const location of location_arry) {
                if (location.location_type == "city") {
                  city = location.value;
                } else if (location.location_type == "region") {
                  state = location.value;
                  if (state) {
                    state = this.get_state_code(state);
                  }
                }
              }
            }
            if (city && state) {
              address = city + ", " + state;
            }
            let employer_arry = [];
            try {
              employer_arry = detail_data.cards.current_jobs_image_list;
            } catch (e) {}
            if (employer_arry && employer_arry.length > 0) {
              for (const emp of employer_arry) {
                if (emp.organization_identifier) {
                  employers.push(emp.organization_identifier.value);
                }
              }
            }
            //fetching linkedin url
            const linkedin_url = detail_data.cards?.overview_fields2?.linkedin?.value;
            if (linkedin_url) {
              employers.push(linkedin_url);
            }
          }

          employers = _.uniq(employers);
          listings.push({
            index: idx,
            url: profileUrl,
            unique_id: id,
            name: name,
            address: address,
            cities: null,
            others: employers.join("\n"),
            found_in_last_crawl: true,
          });
          idx++;
        }
      } catch (e) {
        return listings;
      }
    }
    return listings;
  }

  async optout(job, browser) {
    let listing = job.report_listing;
    let optout_url = this.site.optout_url;

    const page = await browser.newPage(this.proxy);
    await page.goto(optout_url).catch(() => {});

    await page.waitForSelector("input[type=submit]", { timeout: 20000 });
    let button = await page.$("input[type=submit]");

    if (button) {
      let email = job.getParam("email");
      await page.fill("#email", email || "something@mailinator.com");
      let full_name = listing.name.split(" ");
      let first_name = full_name.shift();
      let last_name = full_name.pop();
      let profile_url = job.getParam("url");
      let linkedin_url = job.getParam("linkedin_url");
      await page.fill("#first_name", first_name);
      await page.fill("#last_name", last_name);
      await page.fill("#crunchbase_profile_url", profile_url);
      await page.fill("#linkedin_profile_url", linkedin_url);
      if (await this.captchaSolver.solveHCaptchaToken(page, ".h-captcha", this.logger, 2)) {
        await page.evaluate(() =>
          document.querySelector('#privacy-intake-form .btn[type="submit"]').removeAttribute("disabled"),
        );
        await sleep(2);
        await page.click("input[type=submit]");
        await sleep(5);
        let h3;
        let msg;
        try {
          h3 = await page.waitForSelector("#add-me h3", { timeout: 10000 });
        } catch (e) {}
        if (h3) {
          msg = await this.textContent(page, "#add-me h3");
        }
        if (msg && msg.match(/Thank you/i)) {
          this.logger.debug("optout success, triggering email confirmation");
          (await this.db.email_confirmations.findAll({ where: { report_listing_id: job.report_listing_id } })).forEach(
            async (oldConfirm) => {
              oldConfirm.status = "replaced";
              await oldConfirm.save();
            },
          );

          let confirm = await this.db.email_confirmations.create({
            report_listing_id: job.report_listing_id,
            people_search_site_id: listing.people_search_site_id,
            email: job.getParam("email"),
            subject: "Do Not Sell Request: Verify Your Email",
            link_pattern: "/verification",
            success_pattern: "Thank you for verifying your email",
            browser: true,
            status: "pending",
            operator_id: listing.operator_id,
            email_provider: job.getParam("email_provider"),
          });
          await confirm.schedule_email_sqs_job();
          this.optout_success = true;
          return true;
        } else {
          this.logger.debug("Crunchbase:success message not found");
          return false;
        }
      } else {
        this.logger.debug("Crunchbase: Captcha failed");
        return false;
      }
    } else {
      this.logger.debug("Crunchbase: optout form not found");
      return false;
    }
  }

  async visit_confirm_link(job, link, page) {
    try {
      await page.goto(link, { timeout: 20000 });
    } catch (e) {}
    let verify_request = await page.$(".dg-btn");
    if (verify_request) {
      await page.click(".dg-btn");
    }
    return await this.verify_success_message(job, link, page);
  }

  async verify_optout(job, browser) {
    let listing = await this.db.crawl_listings.findOne({ where: { id: job.report_listing.crawl_listing_id } });
    let crawl_query = await this.db.crawl_queries.findOne({ where: { id: listing.crawl_query_id } });
    let listing_url = crawl_query.url;
    let idx = 1;

    const page = await browser.newPage(this.proxy);
    let listings = [];
    listings = await this.scrape_json_data(page, listing_url, idx);
    if (listings) {
      let found =
        listings &&
        listings.find((listing) => {
          return listing.unique_id == job.report_listing.unique_id;
        });
      return !found;
    } else {
      return true;
    }
  }
}

module.exports = Crunchbase;
