(() => {

    const registerCaptchaWidget = (widgetInfo) => {
        let  widgetsList = document.querySelector('head > captcha-widgets');
        if ( ! widgetsList ) {
            widgetsList = document.createElement("captcha-widgets");
            document.head.appendChild(widgetsList);
        }

        const widget = document.createElement("captcha-widget");

        for (let k in widgetInfo) {
            widget.dataset[k] = widgetInfo[k];
        }
        widgetsList.appendChild(widget);
    }

    let hCaptchaInstance;

    Object.defineProperty(window, "hcaptcha", {
        get: () => {
            return hCaptchaInstance;
        },
        set: (e) => {
            hCaptchaInstance = e;

            const originalRenderFunc = e.render;

            hCaptchaInstance.render = (container, opts) => {
                createHCaptchaWidget(container, opts);
                return originalRenderFunc(container, opts);
            };

            hcaptcha.getResponse = () => document.querySelector('[name=h-captcha-response]').value;
        },
    });

    const createHCaptchaWidget = (container, opts) => {
        const widgetData = {};
        if (typeof container !== 'string') {
            if (!container.id) {
                container.id = "hcaptcha-container-" + Date.now();
            }
            container = container.id;
        }

        widgetData.containerId = container;

        if (opts.callback !== undefined && typeof opts.callback === "function") {
            const key = "hcaptchaCallback" + Date.now();
            widgetData.hcaptchaCallback = opts.callback;
            window.hcaptchaCallback = opts.callback;
        }

        if (opts['expired-callback'] !== undefined && typeof opts['expired-callback'] === "function") {
            const key = "hcaptchaCallback" + Date.now();
            window[key] = opts['expired-callback'];
            widgetData.expiredCallback = opts['expired-callback'];
        }

        registerCaptchaWidget(widgetData)
    }
})()