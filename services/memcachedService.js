const Memcached = require('memcached');

class MemcachedService {

    constructor(server) {
        this.memcached = new Memcached(server);
    }

    async addToList(key, value, time) {
        try {
            await this.add(key, value, time);
        } catch (e) {
            try {
                const append = "||" + value;
                await this.append(key, append);
            } catch (e) {
                throw e;
            }
        }
    }

    async checkListForItem(key, value) {
        try {
            const res = await this.get(key);
            if (res) {
                return res.includes(value);
            } else {
                return false;
            }
        } catch (e) {
            return false;
        }

    }

    async add(key, value, time) {
        return new Promise((resolve, reject) => {
            this.memcached.add(key, value, time, (err, data) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(data);
                }
            });
        });
    }
    async append(key, value) {
        return new Promise((resolve, reject) => {
            this.memcached.append(key, value, (err, data) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(data);
                }
            });
        });
    }
    async get(key) {
        return new Promise((resolve, reject) => {
            this.memcached.get(key, (err, data) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(data);
                }
            });
        });
    }
    async clear(key) {
        return new Promise((resolve, reject) => {
            this.memcached.del(key, (err, data) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(data);
                }
            });
        });
    }
}
MemcachedService.instance = new MemcachedService(process.env.MEMCACHED_SERVER);

module.exports = MemcachedService;
