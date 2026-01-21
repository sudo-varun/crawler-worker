const axios = require("axios");
const {logger} = require("sequelize/lib/utils/logger");


class MailsacClient {

    constructor(logger, services) {
        this.baseURL = 'https://mailsac.com/api';
        // this.defaultDomain = 'mailsac.com';
        this.defaultDomain = 'zoommail1.com';
        this.apiKey = process.env.MAILSAC_KEY;

        this.logger = logger ?? { debug: console.log, error: console.log };
        this.services = services;
    }


    async generateEmail(context) {
        const { optout_params } = context;

        const params = JSON.parse(optout_params);

        if (!params['name']) {
            return false;
        }

        try {

            const name = params['name'];
            const cleanedName = name.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
            const randomPart = Math.random().toString(36).substring(2, 6);

            return await this.generateMailboxForAddress(`${cleanedName}_${randomPart}@${this.defaultDomain}`);

        } catch (e) {
            this.logger.error(e);
            return false;
        }
    }

    async fetchEmail(job) {

        const emailAddress = job.email;
        if (!emailAddress) {
            return false;
        }

        try {

            const subjects = job.subject.toLowerCase().split('|');
            const emails = await this.listInbox(emailAddress);

            for (const email of emails) {
                if (subjects.some(subject => email.subject.toLowerCase().includes(subject))) {
                    this.logger.debug(`email found for ${emailAddress}`);
                    const emailContent = await this.downloadEmail(email.inbox, email._id);
                    return {'html': emailContent}
                }
            }

            return false;

        } catch (e) {
            this.logger.error(e);
            return false;
        }
    }

    async generateMailbox() {
        const randomPart = Math.random().toString(36).substring(2, 10);
        return this.generateMailboxForAddress(`${randomPart}@mailsac.com`);
    }

    async generateMailboxForAddress(email) {

        const postData = {
            info: '',
            forward: '',
            enablews: false,
            webhook: '',
            webhookSlack: '',
            webhookSlackToFrom: false
        };

        try {

            const response = await axios.post(`${this.baseURL}/addresses/${email}`, postData, {
                headers: {'Mailsac-Key': this.apiKey},
            });

        } catch (error) {

            // ignore error if the account already exist
            // (allow for opt-out retries and potential attempts to re-create the same account)
            if (error.response && error.response.data && error.response.data.message) {
                if (error.response.data.message.includes('already owned by current account')) {
                    return email;
                }
            }

            this.logger.error(error.response.data);
            throw error;
        }

        return email;
    }

    async listInbox(mailbox) {
        const response = await axios.get(`${this.baseURL}/addresses/${mailbox}/messages`, {
            headers: {'Mailsac-Key': this.apiKey},
        });
        return response.data;
    }

    async downloadEmail(email, messageId) {
        const response = await axios.get(`${this.baseURL}/body/${email}/${messageId}`, {
            headers: {'Mailsac-Key': this.apiKey},
        });
        return response.data;
    }

    async deleteEmail(email, messageId) {
        await axios.delete(`${this.baseURL}/addresses/${email}/messages/${messageId}`, {
            headers: {'Mailsac-Key': this.apiKey},
        });
    }

    async deleteMailbox(email) {

        try {
            await axios.delete(`${this.baseURL}/addresses/${email}`, {
                headers: {'Mailsac-Key': this.apiKey},
            });
        } catch (e) {
            logger.error(`mailbox removal failed for ${email}`, e);
        }
    }
}


module.exports = {
    MailsacClient
};
