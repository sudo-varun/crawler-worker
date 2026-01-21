

class MailSlurpClient {

    constructor(logger, services) {
        this.baseURL = 'https://api.mailslurp.com';
        this.apiKey = process.env.MAILSLURP_KEY;
        this.logger = logger ?? { debug: console.log, error: console.log };
        this.services = services;
    }

    async generateMailbox() {
        throw new Error("Method 'generateMailbox()' must be implemented.");
    }

    async generateMailboxForAddress(email) {
        throw new Error("Method 'generateMailboxForAddress()' must be implemented.");
    }

    async listInbox(mailbox) {
        throw new Error("Method 'listInbox()' must be implemented.");
    }

    async downloadEmail(email, messageId) {
        throw new Error("Method 'downloadEmail()' must be implemented.");
    }

    async deleteEmail(email, messageId) {
        throw new Error("Method 'deleteEmail()' must be implemented.");
    }

    async deleteMailbox(email) {
        throw new Error("Method 'deleteMailbox()' must be implemented.");
    }
}


module.exports = {
    MailSlurpClient
};
