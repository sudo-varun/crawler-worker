# README

## Project Dependencies 

```
nvm install 16.15.0
npm install -g pm2
npm install
```

## Playwright Dependencies

[https://playwright.dev/docs/intro](Playwright) is commonly used as a test tool. We use its browser
features for the crawler.   

Playwright needs to install its "browsers" -- custom-built versions of chromium, firefox and webkit. 
```
npx playwright install
```

You might get some warnings about your OS not being supported.   
`BEWARE: your OS is not officially supported by Playwright; downloading fallback build.`      
In most cases this is fine and the browsers will still work.

The browser libraries are statically linked against a few versions of a small set of supported linux distros. 
Depending on your distro you'll probably have to deal with installing specific versions of libraries. 

To test if your Playwright works run 
```
node tests/playwright-test.js
```

This launches a few browser instances. If there are any errors with the library dependencies on your distro 
you'll get an error like this. 

```
╔══════════════════════════════════════════════════════╗
║ Host system is missing dependencies to run browsers. ║
║ Missing libraries:                                   ║
║     libicudata.so.66                                 ║
║     libicui18n.so.66                                 ║
║     libicuuc.so.66                                   ║
╚══════════════════════════════════════════════════════╝
```

You'll have to go about installing some (potentially outdated) packages.

### Mint 21.1

These three libraries fixed things on `Linux Mint 21.1` (`Ubuntu 22.04`) but your mileage may vary. 

```
#libicudata.so.66
#libicui18n.so.66
#libicuuc.so.66
wget http://archive.ubuntu.com/ubuntu/pool/main/i/icu/libicu66_66.1-2ubuntu2.1_amd64.deb
sudo dpkg -i libicu66_66.1-2ubuntu2.1_amd64.deb


# libwebp.so.6
wget http://archive.ubuntu.com/ubuntu/pool/main/libw/libwebp/libwebp6_0.6.1-2ubuntu0.20.04.1_amd64.deb
sudo dpkg -i libwebp6_0.6.1-2ubuntu0.20.04.1_amd64.deb


# libffi.so.7
wget http://archive.ubuntu.com/ubuntu/pool/main/libf/libffi/libffi7_3.3-4_amd64.deb
sudo dpkg -i libffi7_3.3-4_amd64.deb
```

### Ubuntu (unknown)

  * `sudo apt-get install -y gir1.2-gstreamer-1.0`
  * `sudo apt-get install -y gstreamer1.0-libav`
  * `sudo apt-get install -y libbrotli1`
  * `sudo apt-get install -y libbrotli-dev`
  * `sudo apt-get install -y libenchant-2-dev`
  * `sudo apt-get install -y libsecret-1-0`
  * `sudo apt-get install -y libnotify4`
  * `sudo apt-get install -y libharfbuzz-icu0`
  * `sudo apt-get install -y libgstreamer-plugins-base1.0-0`
  * `sudo apt-get install -y libhyphen-dev`
  * `sudo apt-get install -y libpng16-16`
  * `sudo apt-get install -y libgles2-mesa`
  * `sudo apt-get install -y libopenjp2-7`
  * `sudo ln -s /usr/lib/x86_64-linux-gnu/libwebp.so.5 /usr/lib/x86_64-linux-gnu/libwebp.so.6`
  * woff2
    * `sudo apt install cmake`
    * `sudo apt-get install build-essential`
    * `git clone --recursive https://github.com/google/woff2.git`
    * `cd woff2`
    * `mkdir out`
    * `cd out`
    * `cmake ..`
    * `make`
    * `sudo make install`
    * `sudo ldconfig`

## Environment variables

These are the environment variables required to start the app.

```
DB_HOST=localhost
DB_USERNAME=root
DB_PASSWORD=root

AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_SESSION_TOKEN=...
AWS_REGION=us-east-1

NODE_ENV=local
DISABLE_HEADLESS=true
```

## Running

Run dev server `npm start`   

Run server daemon `pm2 start index.js`   
Graceful Restart server `pm2 restart index.js`   
Graceful stop server `pm2 stop index.js`   
