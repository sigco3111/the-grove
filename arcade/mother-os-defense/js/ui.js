"use strict";

function syncUI() {
  const now = new Date();
  els.clock.textContent = now.toLocaleTimeString("en-US", { hour12: false });
  document.body.classList.toggle("campaign-mode", state.mode === "campaign");
  if (state.mode === "campaign") {
    syncCampaignUI(now);
    syncSummaryModal();
    return;
  }
  const displayWave = state.phase === "combat" ? state.wave : state.wave + 1;
  const forecast = waveForecast(displayWave || 1, activeOperation());
  document.title = `Mother OS: ${forecast.operationLabel}`;
  els.resourceTitle.textContent = "자원 피드";
  els.creditsLabel.textContent = "크레딧";
  els.livesLabel.textContent = "체력";
  els.scoreLabel.textContent = "점수";
  els.pauseBtn.disabled = false;
  els.speedBtn.disabled = false;
  els.autoBtn.disabled = false;
  els.soundBtn.disabled = false;
  els.linkStatus.textContent = state.gameOver ? "SYS LINK: SEVERED" : state.paused ? "SYS LINK: HOLD" : "SYS LINK: STABLE";
  els.creditsReadout.textContent = `$${fmt(state.credits)}`;
  els.livesReadout.textContent = `${state.lives}/${STARTING_LIVES}`;
  els.scoreReadout.textContent = fmt(state.score).padStart(6, "0");
  els.phaseReadout.textContent = state.phase.toUpperCase();
  els.activeReadout.textContent = String(state.enemies.length).padStart(2, "0");
  els.threatReadout.textContent = forecast.threat;
  els.waveReadout.textContent = operationCompactLabel(forecast.operation);
  els.capacityReadout.textContent = `${String(state.towers.length).padStart(2, "0")} / ${state.towerCapacity}`;
  els.capacityBar.style.width = `${clamp(state.towers.length / state.towerCapacity, 0, 1) * 100}%`;
  const waveTotal = state.wavePlan ? Math.max(1, state.wavePlan.total) : 1;
  const progress = state.phase === "combat"
    ? clamp(state.waveResolved / waveTotal, 0, 1)
    : state.wave > 0 ? 1 : 0;
  els.waveBar.style.width = `${progress * 100}%`;

  if (state.gameOver) {
    els.startWave.textContent = "섹터 재부팅";
    els.startWave.disabled = false;
  } else if (state.phase === "combat") {
    els.startWave.textContent = "섹터 진행 중";
    els.startWave.disabled = true;
  } else if (state.autoStartTimer > 0) {
    els.startWave.textContent = `Auto ${state.autoStartTimer.toFixed(1)}s`;
    els.startWave.disabled = true;
  } else {
    els.startWave.textContent = forecast.bossWave ? "보스 S1 시작" : `섹터 ${forecast.sector} 시작`;
    els.startWave.disabled = false;
  }
  els.pauseBtn.textContent = state.paused ? "재개" : "일시정지";
  els.speedBtn.textContent = `Speed x${SPEEDS[state.speedIndex]}`;
  els.autoBtn.textContent = state.autoAdvance ? "자동 켜짐" : "자동 꺼짐";
  els.autoBtn.classList.toggle("on", state.autoAdvance);
  els.autoBtn.setAttribute("aria-checked", String(state.autoAdvance));
  els.soundBtn.textContent = state.sound ? "소리 켜짐" : "소리 꺼짐";
  els.soundBtn.classList.toggle("on", state.sound);
  els.soundBtn.setAttribute("aria-checked", String(state.sound));
  els.mapBtn.textContent = state.campaign && state.campaign.mapUnlocked ? "시설 나가기" : "지도 잠김";
  els.mapBtn.disabled = !(state.campaign && state.campaign.mapUnlocked);

  for (const button of els.towerList.querySelectorAll(".tower-card")) {
    const def = towerById[button.dataset.tower];
    button.classList.toggle("active", state.placingType === def.id && !state.selectedTowerId);
    button.disabled = state.credits < def.cost || state.towers.length >= state.towerCapacity;
  }

  const logKey = state.logs.join("\n");
  if (logKey !== logRenderKey) {
    logRenderKey = logKey;
    els.logList.innerHTML = state.logs.map((item) => `<span>&gt; ${item}</span>`).join("");
  }
  syncSideTactics();
  syncInspector();
  syncSummaryModal();
}

function syncCampaignUI() {
  const campaign = state.campaign;
  const node = selectedCampaignNode(campaign);
  const visible = visibleCampaignNodes(campaign);
  const available = visible.filter((item) => canEnterCampaignNode(item, campaign));
  const secured = visible.filter((item) => item.secured);
  const progress = visible.length ? Math.round(secured.length / visible.length * 100) : 0;
  document.title = node ? `Mother OS: Campaign / ${node.facility}` : "Mother OS: Campaign Map";
  els.resourceTitle.textContent = "캠페인 피드";
  els.creditsLabel.textContent = "확보됨";
  els.livesLabel.textContent = "경로";
  els.scoreLabel.textContent = "점수";
  els.creditsReadout.textContent = `${secured.length}/${visible.length}`;
  els.livesReadout.textContent = `${available.length} ready`;
  els.scoreReadout.textContent = fmt(campaign.stats.totalScore || 0).padStart(6, "0");
  els.linkStatus.textContent = "SURVEY MAP: STABLE";
  els.phaseReadout.textContent = "CAMPAIGN";
  els.activeReadout.textContent = String(available.length).padStart(2, "0");
  els.threatReadout.textContent = node && node.secured ? "SECURED" : node && canEnterCampaignNode(node, campaign) ? "AVAILABLE" : "LOCKED";
  els.waveReadout.textContent = node ? `${node.facility} / S${String(node.currentSector).padStart(2, "0")}` : "시설 선택";
  els.capacityReadout.textContent = `${secured.length} / ${visible.length}`;
  els.capacityBar.style.width = `${progress}%`;
  els.waveBar.style.width = `${progress}%`;

  if (node && canEnterCampaignNode(node, campaign)) {
    const resumed = node.checkpoint && node.checkpoint.wave > 0;
    els.startWave.textContent = resumed ? "시설 재개" : "시설 시작";
    els.startWave.disabled = false;
  } else if (node && node.secured) {
    els.startWave.textContent = "시설 확보됨";
    els.startWave.disabled = true;
  } else {
    els.startWave.textContent = "경로 선택";
    els.startWave.disabled = true;
  }
  els.upgradeBtn.textContent = "지도 중앙으로";
  els.upgradeBtn.disabled = false;
  els.targetBtn.textContent = "선택 해제";
  els.targetBtn.disabled = !node;
  els.sellBtn.textContent = node && node.secured ? "확보됨" : node && canEnterCampaignNode(node, campaign) ? "진입 가능" : "경로 잠김";
  els.sellBtn.disabled = true;
  els.mapBtn.textContent = "캠페인 지도";
  els.mapBtn.disabled = true;
  els.pauseBtn.textContent = "시점 초기화";
  els.pauseBtn.disabled = false;
  els.speedBtn.textContent = `Visible ${visible.length}`;
  els.speedBtn.disabled = true;
  els.autoBtn.textContent = `Survey ${progress}%`;
  els.autoBtn.disabled = true;
  els.autoBtn.classList.remove("on");
  els.autoBtn.setAttribute("aria-checked", "false");
  els.soundBtn.textContent = state.sound ? "소리 켜짐" : "소리 꺼짐";
  els.soundBtn.classList.toggle("on", state.sound);
  els.soundBtn.setAttribute("aria-checked", String(state.sound));

  for (const button of els.towerList.querySelectorAll(".tower-card")) {
    button.classList.remove("active");
    button.disabled = true;
  }
  const logKey = `campaign:${campaign.selectedNodeId}:${visible.length}:${secured.length}:${available.length}`;
  if (logKey !== logRenderKey) {
    logRenderKey = logKey;
    els.logList.innerHTML = [
      `&gt; ${secured.length} facilities secured.`,
      `&gt; ${available.length} routes available.`,
      node ? `&gt; Selected ${node.facility}.` : "&gt; Select a visible facility."
    ].join("");
  }
}

function syncSummaryModal() {
  if (!els.summaryModal) return;
  const summary = state.summary;
  els.summaryModal.hidden = !summary;
  if (!summary) return;
  els.summaryTitle.textContent = summary.title;
  els.summarySubtitle.textContent = summary.subtitle;
  els.summaryBody.innerHTML = summary.stats
    .map(([label, value]) => `<div class="statbox"><span class="stat-label">${label}</span><span class="value">${value}</span></div>`)
    .join("");
}

function syncInspector() {
  const tower = selectedTower();
  const inspectorKey = tower
    ? [
      "tower",
      tower.id,
      tower.type,
      tower.level,
      tower.targetMode,
      tower.spent,
      tower.refundable,
      Math.floor(state.credits),
      state.phase
    ].join("|")
    : ["cursor", state.placingType || "none", Math.floor(state.credits), state.phase].join("|");
  if (inspectorKey === inspectorRenderKey) return;
  inspectorRenderKey = inspectorKey;
  if (!tower) {
    const def = towerById[state.placingType];
    els.inspectorTitle.textContent = def ? "건설 커서" : "선택된 노드 없음";
    els.inspectorBody.innerHTML = def
      ? `
        <div class="statbox"><span class="stat-label">설계</span><span class="value">${def.name}</span></div>
        <div class="statbox"><span class="stat-label">비용</span><span class="value">$${def.cost}</span></div>
        <div class="statbox"><span class="stat-label">사거리</span><span class="value">${Math.round(def.range)}</span></div>
        <div class="statbox"><span class="stat-label">역할</span><span class="value">${def.role}</span></div>
      `
      : `
        <div class="statbox"><span class="stat-label">상태</span><span class="value">대기</span></div>
        <div class="statbox"><span class="stat-label">건설</span><span class="value">설계 선택</span></div>
      `;
    els.upgradeBtn.disabled = true;
    els.targetBtn.disabled = true;
    els.sellBtn.disabled = true;
    els.upgradeBtn.textContent = "업그레이드";
    els.targetBtn.textContent = "대상";
    els.sellBtn.textContent = "판매";
    return;
  }

  const def = towerById[tower.type];
  const stats = getTowerStats(tower);
  const cost = upgradeCost(tower);
  els.inspectorTitle.textContent = `${def.name} MK-${tower.level}`;
  els.inspectorBody.innerHTML = `
    <div class="statbox"><span class="stat-label">피해</span><span class="value">${Math.round(stats.damage)}</span></div>
    <div class="statbox"><span class="stat-label">사거리</span><span class="value">${Math.round(stats.range)}</span></div>
    <div class="statbox"><span class="stat-label">속도</span><span class="value">${stats.rate.toFixed(2)}/s</span></div>
    <div class="statbox"><span class="stat-label">모드</span><span class="value">${tower.targetMode}</span></div>
  `;
  const maxed = tower.level >= MAX_TOWER_LEVEL;
  els.upgradeBtn.disabled = maxed || state.credits < cost;
  els.targetBtn.disabled = false;
  els.sellBtn.disabled = false;
  els.upgradeBtn.textContent = maxed ? "최대 동기화" : `업그레이드 $${cost}`;
  els.targetBtn.textContent = tower.targetMode;
  els.sellBtn.textContent = isFullRefundEligible(tower) ? `Refund $${sellValue(tower)}` : `Sell $${sellValue(tower)}`;
}
