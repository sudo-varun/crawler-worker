function createEmailConfirmationMock(dbMock, siteName) {
  const EmailConfirmationMock = dbMock.define(
    "email_confirmations",
    {},
    {
      instanceMethods: {
        getSite: function () {
          return {
            crawling_paused: false,
            crawling_enabled: true,
            name: siteName,
          };
        },
      },
    },
  );
  EmailConfirmationMock.findByPk = () => EmailConfirmationMock.findById(1);
  return EmailConfirmationMock;
}

module.exports = createEmailConfirmationMock;
