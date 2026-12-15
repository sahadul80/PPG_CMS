import fs from 'node:fs';
import assert from 'node:assert/strict';

const css = fs.readFileSync('src/app/globals.css', 'utf8');
const component = fs.readFileSync('src/app/components/template/ppg-template-service-catalogue.tsx', 'utf8');
const mobileBlock = css.slice(css.lastIndexOf('/* Mobile service chooser:'));
assert.match(mobileBlock, /@media\s*\(max-width:\s*767px\)/, 'mobile breakpoint exists');
assert.match(mobileBlock, /display:\s*flex\s*!important/, 'mobile service cards use a horizontal track');
assert.match(mobileBlock, /overflow-x:\s*auto/, 'track supports horizontal touch scrolling');
assert.match(mobileBlock, /scroll-snap-type:\s*x\s+mandatory/, 'track snaps card-by-card');
assert.match(mobileBlock, /-webkit-overflow-scrolling:\s*touch/, 'iOS momentum scrolling is enabled');
assert.match(mobileBlock, /flex:\s*0\s+0\s+clamp\(/, 'cards have a fixed responsive slide width');
assert.match(mobileBlock, /data-hide-mobile="true"/, 'CMS mobile visibility rules remain respected');
assert.match(component, /className="ppg-template-catalogue-nav"/, 'carousel retains the accessible service navigation');
assert.match(component, /aria-label="Jump to a service"/, 'service navigation remains labelled for assistive technology');
console.log('PPG mobile service carousel audit: 8/8 passed');
