const fs = require("fs");
const path = require("path");

class EmailService {
  constructor(logger, options) {
    this.logger = logger;
    this.path = options.path;
  }

  async sendScreenshot(page, fileName, emails = null) {
    const aws = require("@aws-sdk/client-ses");
    const nodemailer = require("nodemailer");

    if (!fs.existsSync(this.path)) {
      fs.mkdirSync(this.path);
    }
    await page.screenshot({
      path: this.path + "/" + fileName,
      fullPage: false,
      quality: 10,
      captureBeyondViewport: false,
    });
    const filePath = this.path + "/" + fileName;
    if (!emails || emails.length === 0) {
      emails = ["deleteme-auto@getabine.com"];
    }
    // Create the email message
    const ses = new aws.SES({
      region: process.env.AWS_REGION,
    });

    // create Nodemailer SES transporter
    let transporter = nodemailer.createTransport({
      SES: { ses, aws },
    });

    for (let email of emails) {
      this.sendEmail(transporter, email, filePath);
    }
  }

  sendEmail(transporter, email, filePath) {
    // send some mail
    transporter.sendMail(
      {
        from: "deleteme-auto@getabine.com",
        to: email,
        subject: "Debugging screenshot",
        text: "PFA the attachment",
        attachments: [
          {
            filename: path.basename(filePath),
            path: filePath,
          },
        ],
      },
      (err, info) => {
        if (err) {
          this.logger.debug("Error occurred. " + err.message);
        } else {
          this.logger.debug(`Sent email#${info.messageId} to ${email}`);
        }
      },
    );
  }
  static extract_confirm_link(mail, job) {
    const urlRegex = /(\b(https?):\/\/[-A-Z0-9+&@#\/%?=~_|!:,.;]*[-A-Z0-9+&@#\/%=~_|])/gi;
    let body = mail["html"] || mail["txt"];
    let match = body.match(urlRegex);
    let link;
    if (job.link_pattern.startsWith("regex:")) {
      const test = new RegExp(job.link_pattern.replace("regex:", ""));
      link =
        match &&
        match.find((uri) => {
          return test.test(uri);
        });
    } else {
      link =
        match &&
        match.find((uri) => {
          return uri.includes(job.link_pattern);
        });
    }
    if (!link && mail["html"] && mail["txt"]) {
      match = mail["txt"].match(urlRegex);
      link =
        match &&
        match.find((uri) => {
          return uri.includes(job.link_pattern);
        });
    }
    if (!link) {
      console.debug("Link not found " + job.link_pattern + " " + body);
      return null;
    }
    return link;
  }
}

module.exports = EmailService;
