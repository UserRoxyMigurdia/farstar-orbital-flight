// Show each ship as framed by the hangar camera, with no common metre scale.
// qa/prototypes.mjs captures the three images at 1152 by 720.
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import {prototypes} from '../src/prototypes.js'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1652,height:574}})
  const cells=Object.entries(prototypes).map(([hull,s])=>{
    const shot=readFileSync('qa/manual-'+hull+'-bay.png').toString('base64')
    return `<section><header><b>${s.code}</b><strong>${s.name}</strong><small>${s.id}</small></header>
      <figure><img src="data:image/png;base64,${shot}"></figure>
      <footer>${s.role.split(' · ').slice(0,2).join('　/　')}<span>${s.path}</span></footer></section>`
  })
  await page.setContent(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
    <style>
      *{margin:0;box-sizing:border-box}
      body{display:flex;gap:1px;background:#353739;color:#dde1e1;font:18px 'Microsoft YaHei UI',sans-serif}
      section{position:relative;width:550px;height:574px;background:#0a0d0f;overflow:hidden}
      header,footer{position:absolute;inset-inline:0;padding:0 23px;display:flex;align-items:center;gap:16px;z-index:1}
      header{height:62px;top:0;background:#101315;border-bottom:1px solid #313336}
      b,small,span{font:18px Consolas,monospace;letter-spacing:.04em}
      strong{font-weight:500;letter-spacing:.18em;font-size:22px;color:#fff}
      b{color:#d3b688}
      small,span{margin-left:auto;color:#b1b8ba}
      figure{position:absolute;width:100%;top:62px;bottom:49px;overflow:hidden}
      img{position:absolute;height:548px;top:-42px;left:-3px}
      footer{bottom:0;height:49px;color:#adb7bb;background:#101315;border-top:1px solid #292b2e;font-size:16px}
      span{font-size:16px;color:#b1b8ba}
    </style><body>${cells.join('')}</body></html>`)
  await page.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())))
  await page.screenshot({path:'fleet-f.png'})
}finally{await browser.close()}
