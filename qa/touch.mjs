import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({offline:true,hasTouch:true,isMobile:true,viewport:{width:390,height:844}})
try{
 await p.goto(pathToFileURL(resolve('index.html')).href,{timeout:90000})
 await p.waitForSelector('body[data-ready="1"]',{state:'attached',timeout:45000})
 await p.waitForTimeout(900)
 await p.locator('#touchPilot').tap()
 await p.locator('#mode').waitFor({state:'visible',timeout:3500})
 await p.waitForTimeout(1100)
 await p.screenshot({path:'qa/touch.png'})
 await p.locator('#hold').tap()
 await p.locator('#panelTitle').waitFor({state:'visible'})
 await p.locator('#resume').tap()
 await p.locator('#veil').waitFor({state:'hidden'})
 await p.locator('#touchPilot').tap()
 await p.locator('#mode').waitFor({state:'hidden',timeout:3500})
 assert.equal(await p.locator('#touchPilot').textContent(),'自动')
 await p.locator('#touchGate').tap()
 await p.locator('body[data-region="hole"]').waitFor({state:'attached',timeout:25000})
 await p.waitForTimeout(1700)
 await p.screenshot({path:'qa/touchHole.png'})
 await p.locator('#touchGate').tap()
 await p.locator('body[data-region="earth"]').waitFor({state:'attached',timeout:25000})
 console.log('Touch controls and round trip PASS')
}finally{await b.close()}
