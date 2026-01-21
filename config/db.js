module.exports = {
  HOST: process.env.DB_HOST,
  USER: process.env.DB_USERNAME,
  PASSWORD: process.env.DB_PASSWORD,
  PORT: process.env.DB_PORT || 3306,
  DB: 'deleteme_platform',
  dialect: "mysql",
  pool: {
    max: 10,
    min: 1,
    acquire: 30000,
    idle: 10000
  }
};
