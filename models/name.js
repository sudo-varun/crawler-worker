const {Model} = require('sequelize');

class Name extends Model {
}

module.exports = (sequelize, Sequelize) => {
    Name.init({
        id: {
            type: Sequelize.INTEGER,
            primaryKey: true,
        },
        data_sheet_id: {
            type: Sequelize.INTEGER,
            foreignKey: true,
        },
        title: {
            type: Sequelize.STRING,
        },
        first_name: {
            type: Sequelize.STRING,
        },
        last_name: {
            type: Sequelize.STRING,
        },
        middle_name: {
            type: Sequelize.STRING,
        },
        current: {
            type: Sequelize.BOOLEAN,
        },
        created_at: {
            type: Sequelize.DATE,
        },
        updated_at: {
            type: Sequelize.DATE,
        },
        from_shadow: {
            type: Sequelize.BOOLEAN,
        },
    }, {
        sequelize,
        modelName: 'name',
        tableName: 'names',
        createdAt: 'created_at',
        updatedAt: 'updated_at',
    });

    sequelize.models.data_sheet.hasMany(Name, {foreignKey: 'data_sheet_id'});

    return Name
}
