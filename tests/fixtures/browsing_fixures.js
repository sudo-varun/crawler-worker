const mockBrowser = (page) => { 
    return {
        newPage: async (proxy) => {
            return page;
        }
    }
}

const mockPage = (args) => {
    return {
        goto: async (url, options) => {
            if (args.toThrow) {
                throw args.toThrow;
            }
            return { status: () => args.statusCode };
        }
    }
}

module.exports = { mockBrowser, mockPage }