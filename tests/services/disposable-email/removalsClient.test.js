const { describe, test, expect } = require("@jest/globals");
const { RemovalsClient } = require("../../../services/disposable-email/removalsClient");
TEST_CONFIG = {
  POP3: {
    host: "pop.gmail.com",
    port: 995,
    user: "removalsvarun@gmail.com",
    password: "oban dqas bpnx scoe",
  },
  TIMEOUT: 30000,
};
TEST_CONFIG.services = {
  db: {
    operator_metadata: {
      getOrCreate: async (user_id) => ({
        removals_email: "removals@gmail.com",
        removals_password: "oban dqas bpnx scoe",
        removals_email_checked_at: new Date().setDate(new Date().getDate() - 1),
        save: jest.fn(),
      }),
    },
    sequelize: {
      transaction: async () => ({
        commit: jest.fn(),
        rollback: jest.fn(),
      }),
      query: jest.fn(),
    },
  },
};
describe("generateEmail", () => {
  test("should return email if the inputs are correct", async () => {
    const removalsClient = new RemovalsClient(null, TEST_CONFIG.services);
    const email = await removalsClient.generateEmail({ preferred_email: "test", user_id: "test" });
    expect(email).toEqual("removals+test@gmail.com");
  });
  test("should throw error if the inputs are incorrect", async () => {
    const removalsClient = new RemovalsClient(null, null);
    await expect(removalsClient.generateEmail({ preferred_email: "test", user_id: "test" })).rejects.toThrow();
  });
});
describe("fetchEmail", () => {
  test(
    "should return null if the inputs are correct",
    async () => {
      const removalsClient = new RemovalsClient(null, TEST_CONFIG.services);
      const job = {
        id: 1,
        operator_id: 1,
        email: "removalsvarun@gmail.com",
        verify_link: null,
        reload: jest.fn(),
      };
      removalsClient.setVerifyLinks = jest.fn();
      const email = await removalsClient.fetchEmail({ id: 1, operator_id: 1 });
      expect(email).toEqual(null);
    },
    TEST_CONFIG.TIMEOUT,
  );
});
