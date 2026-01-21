const {MailsacClient} = require("./mailsacClient");
const {MailSlurpClient} = require("./mailSlurpClient");
const {IronvestClient} = require("./ironvestClient");
const {DeleteMeClient} = require("./deleteMeClient");
const {RemovalsClient} = require("./removalsClient");


const EmailProviders = {
    MAILSAC: "mailsac",
    MAILSLURP: "mailslurp",
    IRONVEST: "ironvest",
    DELETEME: "deleteme",
    GMAIL: "gmail",
};


const EmailDomains = {
    'mailsac': ['mailsac.com', 'abmail.msdc.co', 'zoommail1.com']
}


class EmailClientFactory {

    static clientForProvider(type, logger, services) {
        switch(type) {
            case EmailProviders.MAILSAC:
                return new MailsacClient(logger, services);
            case EmailProviders.MAILSLURP:
                return new MailSlurpClient(logger, services);
            case EmailProviders.IRONVEST:
                return new IronvestClient(logger, services);
            case EmailProviders.DELETEME:
                return new DeleteMeClient(logger, services);
            case EmailProviders.GMAIL:
                return new RemovalsClient(logger, services);
            default:
                throw new Error(`Failed to instantiate email client. No provider for ${type}`);
        }
    }

    static clientForAddress(emailAddress, logger, services) {

        const provider = this.providerForAddress(emailAddress);

        if (provider) {
            return EmailClientFactory.clientForProvider(provider, logger, services);
        }
    }

    static providerForAddress(emailAddress) {

        if (!emailAddress || !typeof emailAddress === 'string' || !emailAddress.includes('@')) {
            console.error(`Failed to instantiate email client. Invalid email "${emailAddress}"`);
            return null;
        }

        const emailDomain = emailAddress.split('@')[1];
        for (let [provider, domains] of Object.entries(EmailDomains)) {
            if (domains.some(d => emailDomain.endsWith(d))) {
                return provider;
            }
        }
    }
}


module.exports = {
    EmailProviders,
    EmailClientFactory
};
