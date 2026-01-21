const {Model} = require('sequelize');

class ApifyJob extends Model { }
module.exports = (sequelize, Sequelize) => {
    ApifyJob.init({
        id: {
            type: Sequelize.INTEGER,
            primaryKey: true
          },
        apifyable_id: {
            type: Sequelize.INTEGER
        },
        apifyable_type: {
            type: Sequelize.STRING
        },
        run_id: {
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
        modelName: 'apify_job',
        tableName: 'apify_jobs',
        createdAt: 'created_at',
        updatedAt: 'updated_at'
    });

    return ApifyJob
}
