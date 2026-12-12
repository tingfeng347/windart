import { demoButton } from '../common.js'

// Static captions live next to their controls. Dynamic readouts are updated
// by Hud without reconstructing the canvas or interrupting the current trip.
export const layout = `  <svg class="symbols" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <symbol id="palm-pauseIcon" viewBox="0 0 24 24"><path fill="currentColor" stroke="none" d="M5 4h5v16H5zm9 0h5v16h-5z"/></symbol>
    <symbol id="palm-soundIcon" viewBox="0 0 24 24"><path d="M3 9h4l5-5v16l-5-5H3z" fill="currentColor"/><path d="M16 8q4 4 0 8m3-11q7 7 0 14"/></symbol>
    <symbol id="palm-muteIcon" viewBox="0 0 24 24"><path d="M3 9h4l5-5v16l-5-5H3z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6"/></symbol>
    <symbol id="palm-sunIcon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.6 1.6m12.4 12.4 1.6 1.6m0-15.6-1.6 1.6M5.8 18.2l-1.6 1.6"/></symbol>
    <symbol id="palm-moonIcon" viewBox="0 0 24 24"><path fill="currentColor" d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"/></symbol>
    <symbol id="palm-mapIcon" viewBox="0 0 24 24"><path d="m2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15M15 6v15"/></symbol>
    <symbol id="palm-pinIcon" viewBox="0 0 24 24"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/></symbol>
    <symbol id="palm-flagIcon" viewBox="0 0 24 24"><path d="M5 21V4q3-2 7 0t8 0v10q-4 2-8 0t-7 0"/><path d="M5 4h4v5H5zm8 1h4v5h-4zM9 9h4v5H9zm8 1h3v4h-3z" fill="currentColor" stroke="none"/></symbol>
    <symbol id="palm-driveIcon" viewBox="0 0 24 24"><path d="m3 10 2-6h14l2 6 1 2v6H2v-6zm0 0h18M5 14h2m10 0h2M4 18v2m16-2v2"/></symbol>
    <symbol id="palm-cameraIcon" viewBox="0 0 24 24"><path d="M2 7h5l2-3h6l2 3h5v13H2Z"/><circle cx="12" cy="13" r="4"/></symbol>
    <symbol id="palm-playIcon" viewBox="0 0 24 24"><path fill="currentColor" d="M6 4v16l13-8Z"/></symbol>
    <symbol id="palm-closeIcon" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></symbol>
    <symbol id="palm-radioIcon" viewBox="0 0 24 24"><path d="M4 10v4m4-8v12m4-16v20m4-15v10m4-7v4"/></symbol>
    <symbol id="palm-leftIcon" viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></symbol>
    <symbol id="palm-upIcon" viewBox="0 0 24 24"><path d="m5 15 7-7 7 7"/></symbol>
  </svg>
  <canvas tabindex="0" id="palm-city" data-a11y="棕榈海湾三维游戏场景，使用方向键或 WASD 驾驶，按 Esc 查看操作|Drive with the arrows or WASD. Press Esc to see controls."></canvas>
  <div id="palm-loader">
    <div class="logo"><img src="./palmline/icon.svg" alt=""><span>Palmline</span><small>SOLANA BAY</small></div>
    <div id="palm-loadingLine"><i></i></div>
    <p id="palm-loadingStatus" role="status"></p>
    <div class="palm-recovery" hidden>
      <button data-action="gallery" data-caption="返回作品集|Back to gallery"></button>
      <button id="palm-retry" data-caption="重新载入|Reload"></button>
    </div>
  </div>
  <div id="palm-hud" hidden>
    <div class="logo"><img src="./palmline/icon.svg" alt=""><span>Palmline</span><small>SOLANA BAY</small></div>
    <section class="status">
      <div class="data">
        <div class="clock"><svg><use id="palm-skyIcon" href="#palm-sunIcon"/></svg><span id="palm-clockText">18:24</span></div>
        <strong id="palm-cash">$2,500</strong>
      </div>
      <button class="round" id="palm-sound" ><svg><use id="palm-speaker" href="#palm-soundIcon"/></svg></button>
      <button class="round" id="palm-pause" data-a11y="暂停游戏|Pause game" data-title="暂停 Esc|Pause · Esc"><svg><use href="#palm-pauseIcon"/></svg></button>
    </section>
    <button id="palm-radio" hidden><svg><use href="#palm-radioIcon"/></svg><span data-caption="98.6 FM · 海岸电台|98.6 FM · Coast Radio"></span></button>
    <section id="palm-navigation">
      <button id="palm-task" data-a11y="查看任务|Choose a mission"><span class="diamond"><svg><use href="#palm-flagIcon"/></svg></span><span><b id="palm-taskName"></b><span id="palm-instruction"></span></span><em id="palm-goalRange"></em></button>
      <button id="palm-radar" data-a11y="展开城市地图|Open city map" data-title="城市地图 M|City map · M"><canvas id="palm-mini" width="500" height="500"></canvas></button>
      <div class="street"><svg><use href="#palm-pinIcon"/></svg><span id="palm-street"></span></div>
    </section>
    <section id="palm-cluster">
      <svg id="palm-tach" viewBox="0 0 240 185" aria-hidden="true"><g id="palm-ticks"></g><path id="palm-needle"/></svg>
      <div class="readout"><span id="palm-speed">000</span><div><b id="palm-gear">N</b><span>KM/H</span></div></div>
      <div id="palm-vehicleName"></div>
    </section>
    <section id="palm-hint" data-a11y="快捷操作|Keyboard shortcuts"></section>
    <div id="palm-event" role="status" hidden></div>
    <button id="palm-enter" hidden><kbd>F</kbd><span></span></button>
    <section id="palm-touch" data-a11y="触屏操作|Touch controls">
      <div class="directions">
        <button data-drive="KeyA" data-a11y="向左|Turn left"><svg><use href="#palm-leftIcon"/></svg></button>
        <button data-drive="KeyD" data-a11y="向右|Turn right"><svg class="reverse"><use href="#palm-leftIcon"/></svg></button>
      </div>
      <div class="pedals">
        <button data-drive="Space" id="palm-handbrake"></button>
        <button data-drive="KeyS" data-a11y="刹车和倒车|Brake or reverse"><svg class="reverse"><use href="#palm-upIcon"/></svg></button>
        <button data-drive="KeyW" data-a11y="前进|Accelerate"><svg><use href="#palm-upIcon"/></svg></button>
      </div>
      <div class="aux">
        <button data-drive="KeyC" data-a11y="切换视角|Switch camera"><svg><use href="#palm-cameraIcon"/></svg></button>
        <button data-drive="KeyF" data-a11y="上下车|Enter or leave car"><svg><use href="#palm-driveIcon"/></svg></button>
        <button data-drive="ShiftLeft" id="palm-sprint" hidden data-caption="跑|Run"></button>
      </div>
    </section>
  </div>
  <dialog id="palm-menu" aria-labelledby="palm-menuTitle">
    <div class="panel">
      <header><div><small>PALMLINE &nbsp; / &nbsp; SOLANA BAY</small><h1 id="palm-menuTitle"></h1></div><div class="palm-dialog-actions">${demoButton('zh')}<button class="round" id="palm-close" data-a11y="关闭菜单|Close menu"><svg><use href="#palm-closeIcon"/></svg></button></div></header>
      <nav data-a11y="暂停菜单|Pause menu"><button data-panel="map" data-caption="地图|Map"></button><button data-panel="trips" data-caption="任务|Trips"></button><button data-panel="garage" data-caption="车库|Garage"></button><button data-panel="options" data-caption="设置与操作|Settings"></button></nav>
      <div class="content">
        <section id="palm-map" hidden>
          <canvas id="palm-atlas" width="800" height="1120" data-a11y="点击地图设置导航点|Tap the map to set a waypoint"></canvas>
          <div class="mapInfo">
            <small>SOLANA BAY</small><h2 id="palm-district"></h2><p id="palm-routeInfo"></p>
            <p class="muted" data-caption="点击地图设置目的地，当前任务会结束。|Tap to set a destination and end the active mission."></p>
            <div class="legend"><span data-caption="▲　当前位置|▲　You are here"></span><span data-caption="◆　目的地|◆　Destination"></span><span data-caption="●　停放车辆|●　Parked car"></span></div>
            <button id="palm-freeRoam" class="soft" data-caption="结束导航与任务|Clear route and mission"></button>
          </div>
        </section>
        <section id="palm-trips" hidden><div id="palm-taskList"></div><button id="palm-cancelTask" class="soft" data-caption="自由漫游|Free roam"></button></section>
        <section id="palm-garage" hidden>
          <small>GARAGE &nbsp; / &nbsp; CORSA GT</small><h2 data-caption="跑车改色|Change paint"></h2>
          <p data-caption="为初始座驾 Corsa GT 选择车漆，已购颜色可免费切换。|Choose a finish for your Corsa GT. Switch between owned colours for free."></p>
          <div id="palm-colors"></div><p id="palm-paintStatus" role="status"></p>
          <button class="soft" id="palm-resetCar" data-caption="回到附近道路|Return to the road"></button>
        </section>
        <section id="palm-options" hidden>
          <div class="prefs">
            <label><span data-caption="画质|Quality"></span><select id="palm-quality"><option value="auto" data-caption="自动|Auto"></option><option value="high" data-caption="精细|High"></option><option value="low" data-caption="流畅|Low"></option></select></label>
            <label><span data-caption="时段|Light"></span><select id="palm-lighting"><option value="0" data-caption="日落|Sunset"></option><option value="1" data-caption="夜晚|Night"></option><option value="2" data-caption="清晨|Morning"></option><option value="3" data-caption="午后|Afternoon"></option></select></label>
            <button id="palm-radioToggle" class="soft"></button><button id="palm-soundToggle" class="soft"></button>
          </div>
          <div class="keymap"></div>
        </section>
      </div>
      <footer><span id="palm-balance"></span><button id="palm-resume"><svg><use href="#palm-playIcon"/></svg><span data-caption="继续游戏|Resume"></span></button></footer>
    </div>
  </dialog>
`

export function localize(host, language) {
  const index = language === 'zh' ? 0 : 1
  for (const node of host.querySelectorAll('[data-caption],[data-a11y],[data-title]')) {
    const { caption, a11y, title } = node.dataset
    if (caption) node.textContent = caption.split('|')[index]
    if (a11y) node.ariaLabel = a11y.split('|')[index]
    if (title) node.title = title.split('|')[index]
  }
}
