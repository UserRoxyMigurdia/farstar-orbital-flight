import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
const page=await browser.newPage({offline:true,viewport:{width:1600,height:900}})
page.on('console',msg=>console.log(msg.type(),msg.text().slice(0,2400)))
page.on('pageerror',e=>console.log(e.message,e.stack.slice(0,450)))
try{
 await page.goto(pathToFileURL(resolve('index.html')).href)
 await page.waitForSelector('body[data-ready="1"]',{state:'attached',timeout:30000})
 console.log(await page.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}))
 await page.waitForTimeout(1100)
 await page.screenshot({path:'qa/start.png',timeout:20000})
 await page.keyboard.down("w")
 await page.waitForTimeout(1400)
 await page.screenshot({path:'qa/thrust.png'})
 await page.keyboard.up("w")
 await page.keyboard.press('r')
 await page.mouse.move(680,430)
 await page.mouse.down({button:'right'})
 await page.mouse.move(1125,483,{steps:10})
 await page.mouse.up({button:'right'})
 await page.screenshot({path:'qa/sunward.png'})
 await page.keyboard.press('r')
 await page.setViewportSize({width:390,height:844})
 await page.waitForTimeout(1600)
 await page.screenshot({path:'qa/phone.png'})
}finally{await browser.close()}
