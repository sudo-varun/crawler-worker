const {Model} = require('sequelize');

class Proxy extends Model { }
module.exports = (sequelize, Sequelize) => {
    Proxy.init({
        name: {
            type: Sequelize.STRING
        },
        host: {
            type: Sequelize.STRING
        },
        port: {
            type: Sequelize.STRING
        },
        username: {
            type: Sequelize.STRING
        },
        password: {
            type: Sequelize.STRING
        },
        created_at: {
            type: Sequelize.TIME
        },
        updated_at: {
            type: Sequelize.TIME
        }
    },{
        sequelize,
        modelName: 'proxy',
        tableName: 'proxies',
        createdAt: 'created_at',
        updatedAt: 'updated_at'
    })
    return Proxy;
}
