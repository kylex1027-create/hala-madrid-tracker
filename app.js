(function () {
  "use strict";

  const FALLBACK_SVG =
    "data:image/svg+xml;charset=UTF-8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480">' +
        '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0b1730"/><stop offset="100%" stop-color="#1d3b8b"/></linearGradient></defs>' +
        '<rect width="640" height="480" fill="url(#g)"/>' +
        '<circle cx="320" cy="230" r="70" fill="none" stroke="#e5be42" stroke-width="4"/>' +
        '<text x="320" y="242" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="34" font-weight="bold">HALA MADRID</text>' +
      "</svg>"
    );

  function ratingClass(score) {
    if (score === null || score === undefined) return "rating-neutral";
    if (score >= 8.5) return "rating-gold";
    if (score >= 7.5) return "rating-green";
    return "rating-blue";
  }

  function showToast(msg) {
    const el = document.getElementById("toastMsg");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      el.hidden = true;
    }, 2800);
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(successMsg || "已复制到剪贴板！"),
        () => fallbackCopy(text, successMsg)
      );
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(successMsg || "已复制到剪贴板！");
    } catch (_) {
      showToast("请长按文本框手动复制");
    }
    document.body.removeChild(ta);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderApp(data) {
    if (!data || !data.lastMatch) return;
    const { meta, lastMatch, clubStatus } = data;

    // Topbar meta
    document.getElementById("metaUpdatedAt").textContent =
      "更新于 " + (meta.updatedAt || "");

    // 1. Hero Match
    document.getElementById("matchComp").textContent = lastMatch.competition;
    document.getElementById("matchStatus").textContent = lastMatch.statusText;
    document.getElementById("matchDate").textContent = lastMatch.dateBeijing;
    document.getElementById("matchVenue").textContent = lastMatch.venue;

    const home = lastMatch.homeTeam;
    const away = lastMatch.awayTeam;
    const homeCol = document.getElementById("homeTeamCol");
    const awayCol = document.getElementById("awayTeamCol");
    const homeBadge = document.getElementById("homeTeamBadge");
    const awayBadge = document.getElementById("awayTeamBadge");

    homeCol.classList.toggle("is-rm", !!lastMatch.isRealMadridHome);
    awayCol.classList.toggle("is-rm", !lastMatch.isRealMadridHome);
    homeBadge.classList.toggle("rm-avatar", !!lastMatch.isRealMadridHome);
    awayBadge.classList.toggle("rm-avatar", !lastMatch.isRealMadridHome);

    const rmCrestHtml =
      '<img src="assets/images/real-madrid-crest.svg" alt="皇家马德里" class="rm-crest-img" />';
    if (lastMatch.isRealMadridHome) {
      homeBadge.innerHTML = rmCrestHtml;
      awayBadge.textContent = away.shortName;
    } else {
      homeBadge.textContent = home.shortName;
      awayBadge.innerHTML = rmCrestHtml;
    }
    document.getElementById("homeTeamName").textContent = home.name;
    document.getElementById("awayTeamName").textContent = away.name;
    document.getElementById("homeTeamMeta").textContent =
      `${home.formation} · ${home.coach}`;
    document.getElementById("awayTeamMeta").textContent =
      `${away.formation} · ${away.coach}`;

    const homeScoreEl = document.getElementById("homeScore");
    const awayScoreEl = document.getElementById("awayScore");
    homeScoreEl.textContent = home.score;
    awayScoreEl.textContent = away.score;
    homeScoreEl.classList.toggle("rm-win", !!lastMatch.isRealMadridHome);
    awayScoreEl.classList.toggle("rm-win", !lastMatch.isRealMadridHome);

    document.getElementById("halfTimeTag").textContent =
      `半场 ${home.halfTimeScore} - ${away.halfTimeScore}`;
    document.getElementById("matchHeadline").textContent = lastMatch.headline;

    // Goals & Assists
    const goalsEl = document.getElementById("goalsList");
    goalsEl.innerHTML = (lastMatch.goals || [])
      .map(
        (g) => `
      <div class="goal-item">
        <span class="goal-minute">${escapeHtml(g.minute)}</span>
        <div class="goal-main">
          <span class="goal-scorer">⚽ ${escapeHtml(g.scorer)}</span>
          <span class="goal-type">${escapeHtml(g.type)} · ${escapeHtml(g.scoreAfter)}</span>
          ${g.assist ? `<span class="goal-assist">🅰️ 助攻/制造：${escapeHtml(g.assist)}</span>` : ""}
        </div>
        ${g.highlight ? `<div class="goal-subdesc">${escapeHtml(g.highlight)}</div>` : ""}
      </div>
    `
      )
      .join("");

    // MVP
    if (lastMatch.mvp) {
      const m = lastMatch.mvp;
      document.getElementById("mvpStrip").innerHTML = `
        <div class="mvp-inner">
          <img class="mvp-photo" src="${escapeHtml(m.photo)}" alt="${escapeHtml(m.name)}" onerror="this.src='${FALLBACK_SVG}'" />
          <div>
            <div class="mvp-title-row">
              <span class="mvp-tag">⭐ 本场最佳球员 MVP</span>
              <span class="mvp-name">#${escapeHtml(m.number)} ${escapeHtml(m.name)}</span>
              <span class="mvp-rating-badge">${Number(m.rating).toFixed(1)} 分</span>
            </div>
            <p class="mvp-desc">${escapeHtml(m.summary)}</p>
          </div>
        </div>
      `;
    }

    // Recent Form
    document.getElementById("recentFormSummary").textContent =
      clubStatus.recentFormSummary || "";
    document.getElementById("recentFormPills").innerHTML = (
      clubStatus.recentMatches || []
    )
      .map(
        (m) => `
      <div class="form-chip" title="${escapeHtml(m.date)} ${escapeHtml(m.comp)} (${escapeHtml(m.venue)}) vs ${escapeHtml(m.opponent)}">
        <span class="form-chip-res res-${escapeHtml(m.result)}">${escapeHtml(m.score)}</span>
        <span class="form-chip-opp">${escapeHtml(m.opponent)}</span>
      </div>
    `
      )
      .join("");

    // 1.5 Homepage Upcoming Schedule Strip + Next Match Preview Modal
    const fixtures = clubStatus.upcomingFixtures || [];
    const preview = clubStatus.nextMatchPreview || null;
    const homeScheduleEl = document.getElementById("homeScheduleStrip");

    function openPreviewModal() {
      if (!preview) return;
      const modal = document.getElementById("previewModal");
      document.getElementById("previewCompBadge").textContent =
        preview.competition || "下一场赛前前瞻预测";
      document.getElementById("previewModalTitle").textContent =
        preview.matchTitle || "皇马下一场比赛前瞻";
      document.getElementById("previewMetaLine").textContent =
        `${preview.kickoffBeijing || ""} · ${preview.venue || ""}`;

      const wp = preview.winProb || { rmWin: 70, draw: 20, oppWin: 10 };
      const bodyEl = document.getElementById("previewModalBody");
      bodyEl.innerHTML = `
        <p class="preview-headline">🔮 ${escapeHtml(preview.headline)}</p>

        <div class="preview-score-box">
          <div class="pred-score-main">
            <span class="pred-label">赛前比分预测</span>
            <div class="pred-score-val">${escapeHtml(preview.predictedScore)}</div>
            <span class="pred-alt">${escapeHtml(preview.altScore || "")} · ${escapeHtml(preview.confidence || "")}</span>
          </div>
          <div>
            <div class="prob-labels">
              <span style="color:var(--rm-royal);">皇马胜 ${wp.rmWin}%</span>
              <span style="color:var(--text-muted);">平 ${wp.draw}%</span>
              <span style="color:var(--text-muted);">对手胜 ${wp.oppWin}%</span>
            </div>
            <div class="prob-bar">
              <div class="prob-rm" style="width:${wp.rmWin}%"></div>
              <div class="prob-draw" style="width:${wp.draw}%"></div>
              <div class="prob-opp" style="width:${wp.oppWin}%"></div>
            </div>
            <div class="pred-alt">基于主客场战力、12月状态走势与历史交锋综合评估</div>
          </div>
        </div>

        <div class="preview-info-grid">
          <div class="preview-info-card">
            <h4 class="preview-section-title">⚔️ 对手近况</h4>
            <div>${escapeHtml(preview.opponentProfile)}</div>
          </div>
          <div class="preview-info-card">
            <h4 class="preview-section-title">📜 历史交锋</h4>
            <div>${escapeHtml(preview.h2hSummary)}</div>
          </div>
        </div>

        <div>
          <h4 class="preview-section-title">🎯 本场三大胜负手看点</h4>
          <div class="preview-factors">
            ${(preview.keyFactors || [])
              .map(
                (kf) => `
              <div class="preview-factor-item">
                <strong>${escapeHtml(kf.title)}</strong>
                <span>${escapeHtml(kf.detail)}</span>
              </div>
            `
              )
              .join("")}
          </div>
        </div>

        ${
          preview.predictedLineup
            ? `
          <div>
            <h4 class="preview-section-title">📋 皇马预计首发（${escapeHtml(preview.predictedLineup.formation)}）</h4>
            <div class="preview-xi-chips">
              ${(preview.predictedLineup.players || [])
                .map((pl) => `<span class="xi-chip">${escapeHtml(pl)}</span>`)
                .join("")}
            </div>
          </div>
        `
            : ""
        }

        <button type="button" class="btn-primary-gold" id="btnSharePreview">
          📋 复制本场前瞻预测发微信
        </button>
      `;

      const btnSharePreview = document.getElementById("btnSharePreview");
      if (btnSharePreview) {
        btnSharePreview.onclick = () => {
          const text = `${preview.shareNote || preview.headline}\n👉 查看完整前瞻与皇马动态：${window.location.href}`;
          copyText(text, "已复制下一场前瞻预测与链接！快去微信粘贴分享吧 ⚽");
        };
      }
      modal.hidden = false;
    }

    if (homeScheduleEl && fixtures.length) {
      homeScheduleEl.innerHTML = fixtures
        .slice(0, 4)
        .map((f, idx) => {
          const isNext = idx === 0;
          if (isNext) {
            return `
              <button type="button" class="sched-card is-next" id="btnHomeNextPreview">
                <div>
                  <div class="sched-top">
                    <span class="sched-comp">下一场 · ${escapeHtml(f.comp)}</span>
                    <span class="sched-tag">${escapeHtml(f.tag)}</span>
                  </div>
                  <div class="sched-opp">皇家马德里 vs ${escapeHtml(f.opponent)}</div>
                  <div class="sched-meta">${escapeHtml(f.dateDisplay)} · ${escapeHtml(f.venue)}</div>
                </div>
                <div class="sched-next-cta">
                  <span>🔮 查看赛前前瞻预测</span>
                  <span id="homeNextCd">点此展开 ↗</span>
                </div>
              </button>
            `;
          }
          return `
            <div class="sched-card">
              <div>
                <div class="sched-top">
                  <span class="sched-comp">${escapeHtml(f.comp)}</span>
                  <span class="sched-tag">${escapeHtml(f.tag)}</span>
                </div>
                <div class="sched-opp">vs ${escapeHtml(f.opponent)}</div>
              </div>
              <div class="sched-meta">${escapeHtml(f.dateDisplay)} · ${escapeHtml(f.venue)}</div>
            </div>
          `;
        })
        .join("");

      const nextBtn = document.getElementById("btnHomeNextPreview");
      if (nextBtn) {
        nextBtn.addEventListener("click", openPreviewModal);
      }
    }

    // 2. Video Highlights (小周侃球 primary + 天蓝足球 + 硬核足球)
    const hlList = lastMatch.highlights || [];
    const primaryHl = hlList.find((h) => h.isPrimary) || hlList[0];
    const secondaryHls = hlList.filter((h) => h !== primaryHl);

    function renderHlCard(h, isPrimary) {
      if (!h) return "";
      const firstChar = (h.creator || "皇").charAt(0);
      return `
        <article class="hl-card ${isPrimary ? "is-primary" : ""}">
          <div>
            <div class="hl-top-row">
              <div class="hl-creator-wrap">
                <div class="hl-avatar">${escapeHtml(firstChar)}</div>
                <div>
                  <div class="hl-creator-name">${escapeHtml(h.creator)}</div>
                  <div class="hl-style-tag">${escapeHtml(h.styleTag)}</div>
                </div>
              </div>
              <span class="hl-badge">${escapeHtml(h.badge)}</span>
            </div>
            <h3 class="hl-title"><a href="${escapeHtml(h.douyinVideoSearchUrl || h.douyinUserUrl || "#")}" target="_blank" rel="noopener noreferrer">${escapeHtml(h.title)}</a></h3>
            <p class="hl-desc">${escapeHtml(h.desc)}</p>
            ${h.profileNote ? `<p class="hl-style-tag" style="margin:-8px 0 14px;">📌 ${escapeHtml(h.profileNote)}</p>` : ""}
          </div>
          <div class="hl-actions">
            ${
              h.douyinUserUrl
                ? `<a class="btn-douyin" href="${escapeHtml(h.douyinUserUrl)}" target="_blank" rel="noopener noreferrer">🏠 进入抖音主页</a>`
                : ""
            }
            <a class="btn-user-home" href="${escapeHtml(h.douyinVideoSearchUrl)}" target="_blank" rel="noopener noreferrer">
              ▶ 搜本场解说视频
            </a>
            ${
              h.xiaohongshuUrl
                ? `<a class="btn-xhs" href="${escapeHtml(h.xiaohongshuUrl)}" target="_blank" rel="noopener noreferrer">📕 小红书</a>`
                : ""
            }
            ${
              h.weiboUrl
                ? `<a class="btn-xhs" href="${escapeHtml(h.weiboUrl)}" target="_blank" rel="noopener noreferrer">📣 微博</a>`
                : ""
            }
            <button type="button" class="btn-copy-kw" data-kw="${escapeHtml(h.searchKeyword)}">
              📋 复制搜索词去App看
            </button>
          </div>
        </article>
      `;
    }

    const hlContainer = document.getElementById("highlightsContainer");
    hlContainer.innerHTML = `
      ${renderHlCard(primaryHl, true)}
      <div class="highlight-secondary-stack">
        ${secondaryHls.map((h) => renderHlCard(h, false)).join("")}
      </div>
    `;

    hlContainer.querySelectorAll(".btn-copy-kw").forEach((btn) => {
      btn.addEventListener("click", () => {
        const kw = btn.getAttribute("data-kw") || "";
        copyText(
          kw,
          `已复制「${kw}」，打开抖音或小红书粘贴即可观看！`
        );
      });
    });

    // Official links
    document.getElementById("officialLinksGrid").innerHTML = (
      lastMatch.officialLinks || []
    )
      .map(
        (item) => `
      <a class="official-link-item" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">
        <span class="official-link-tag">${escapeHtml(item.tag)} ↗</span>
        <span class="official-link-label">${escapeHtml(item.label)}</span>
      </a>
    `
      )
      .join("");

    // 3. Pitch Lineup & Player Ratings
    const lineup = lastMatch.lineup || { starters: [], substitutes: [] };
    document.getElementById("formationBadge").textContent =
      lineup.formation || "4-2-3-1";
    document.getElementById("coachLabel").textContent =
      "主帅：" + (meta.coach || "何塞·穆里尼奥").split(" ")[0];

    const pitchGrid = document.getElementById("pitchGrid");
    const spotlight = document.getElementById("playerSpotlight");

    pitchGrid.innerHTML = (lineup.starters || [])
      .map(
        (p, idx) => `
      <button
        type="button"
        class="pitch-player ${p.pos === "GK" ? "is-gk" : ""} ${idx === (lineup.starters.length - 1) ? "is-active" : ""}"
        style="grid-row: ${p.row}; grid-column: ${p.col};"
        data-pidx="${idx}"
      >
        <div class="pitch-shirt">${escapeHtml(p.number)}</div>
        <span class="pitch-rating-pill ${ratingClass(p.rating)}">${Number(p.rating).toFixed(1)}</span>
        <span class="pitch-player-name">${escapeHtml(p.name)}</span>
        <span class="pitch-player-badges">${escapeHtml((p.badges || []).slice(0, 2).join(" "))}</span>
      </button>
    `
      )
      .join("");

    function updateSpotlight(p) {
      if (!p) return;
      spotlight.innerHTML = `<strong>#${escapeHtml(p.number)} ${escapeHtml(p.name)}（${escapeHtml(p.pos)} · ${Number(p.rating).toFixed(1)}分）</strong>：${escapeHtml(p.note)}`;
    }

    const mvpStarter =
      (lineup.starters || []).slice().sort((a, b) => b.rating - a.rating)[0];
    updateSpotlight(mvpStarter);

    pitchGrid.querySelectorAll(".pitch-player").forEach((btn) => {
      btn.addEventListener("click", () => {
        pitchGrid
          .querySelectorAll(".pitch-player")
          .forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        const p = lineup.starters[Number(btn.getAttribute("data-pidx"))];
        updateSpotlight(p);
      });
    });

    // Sorted Starters Ratings Leaderboard
    const sortedStarters = (lineup.starters || [])
      .slice()
      .sort((a, b) => (b.rating || 0) - (a.rating || 0));

    document.getElementById("startersRatingsList").innerHTML = sortedStarters
      .map(
        (p) => `
      <div class="rating-row">
        <div class="rating-num">#${escapeHtml(p.number)}</div>
        <div>
          <div class="rating-info-top">
            <span class="rating-name">${escapeHtml(p.name)}</span>
            <span class="rating-pos">${escapeHtml(p.pos)}</span>
            ${(p.badges || [])
              .map((b) => `<span class="rating-mini-badge">${escapeHtml(b)}</span>`)
              .join("")}
          </div>
          <div class="rating-note">${escapeHtml(p.note)}</div>
        </div>
        <div class="rating-score-box ${ratingClass(p.rating)}">${Number(p.rating).toFixed(1)}</div>
      </div>
    `
      )
      .join("");

    document.getElementById("subsRatingsList").innerHTML = (
      lineup.substitutes || []
    )
      .map(
        (s) => `
      <div class="rating-row">
        <div class="rating-num">#${escapeHtml(s.number)}</div>
        <div>
          <div class="rating-info-top">
            <span class="rating-name">${escapeHtml(s.name)}</span>
            <span class="rating-mini-badge">${escapeHtml(s.inMinute)} 换下 ${escapeHtml(s.replaced)}</span>
          </div>
          <div class="rating-note">${escapeHtml(s.note)}</div>
        </div>
        <div class="rating-score-box ${ratingClass(s.rating)}">${s.rating ? Number(s.rating).toFixed(1) : "—"}</div>
      </div>
    `
      )
      .join("");

    // 4. Photos, Tactical Recap & Match Stats
    const photosGrid = document.getElementById("matchPhotosGrid");
    photosGrid.innerHTML = (lastMatch.photos || [])
      .map(
        (ph, i) => `
      <article class="photo-card" data-photo-idx="${i}">
        <div class="photo-img-wrap">
          <img src="${escapeHtml(ph.src)}" alt="${escapeHtml(ph.title)}" loading="lazy" onerror="this.src='${FALLBACK_SVG}'" />
          <span class="photo-tag">${escapeHtml(ph.tag)}</span>
        </div>
        <div class="photo-body">
          <h4 class="photo-title">${escapeHtml(ph.title)}</h4>
          <p class="photo-caption">${escapeHtml(ph.caption)}</p>
        </div>
      </article>
    `
      )
      .join("");

    photosGrid.querySelectorAll(".photo-card").forEach((card) => {
      card.addEventListener("click", () => {
        const ph = lastMatch.photos[Number(card.getAttribute("data-photo-idx"))];
        if (!ph) return;
        const modal = document.getElementById("photoModal");
        const img = document.getElementById("photoModalImg");
        img.src = ph.src;
        img.onerror = function () {
          this.src = FALLBACK_SVG;
        };
        document.getElementById("photoModalTitle").textContent = ph.title;
        document.getElementById("photoModalDesc").textContent = ph.caption;
        modal.hidden = false;
      });
    });

    document.getElementById("tacticalTakeaway").textContent =
      lastMatch.tacticalTakeaway || "";
    document.getElementById("keyMomentsList").innerHTML = (
      lastMatch.keyMoments || []
    )
      .map(
        (km) => `
      <div class="timeline-item">
        <span class="tl-min">${escapeHtml(km.minute)}</span>
        <span>${escapeHtml(km.icon)}</span>
        <span>${escapeHtml(km.text)}</span>
      </div>
    `
      )
      .join("");

    document.getElementById("statsHomeLabel").textContent = home.name;
    document.getElementById("statsAwayLabel").textContent = away.name;
    document.getElementById("matchStatsList").innerHTML = (
      lastMatch.stats || []
    )
      .map((st) => {
        const total = (Number(st.home) || 0) + (Number(st.away) || 0) || 1;
        const homePct = Math.round(((Number(st.home) || 0) / total) * 100);
        const awayPct = 100 - homePct;
        return `
        <div class="stat-row">
          <div class="stat-row-top">
            <span>${escapeHtml(st.homeText)}</span>
            <span class="stat-label">${escapeHtml(st.label)}</span>
            <span class="rm-text">${escapeHtml(st.awayText)}</span>
          </div>
          <div class="stat-dual-bar">
            <div class="stat-bar-home" style="width: ${homePct}%"></div>
            <div class="stat-bar-away" style="width: ${awayPct}%"></div>
          </div>
        </div>
      `;
      })
      .join("");

    // 5. All-Competitions Season Progress & Standings (西甲 / 欧冠 / 国王杯 / 西超杯)
    const compsEl = document.getElementById("competitionsGrid");
    if (compsEl && Array.isArray(clubStatus.competitions)) {
      compsEl.innerHTML = clubStatus.competitions
        .map((c) => {
          let detailHtml = "";
          if (c.type === "league" && Array.isArray(c.table)) {
            detailHtml = `
              <div class="table-wrap">
                <table class="standings-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>球队</th>
                      <th>场</th>
                      <th>胜/平/负</th>
                      <th>净胜</th>
                      <th>积分</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${c.table
                      .map(
                        (r) => `
                      <tr class="${r.isRealMadrid ? "is-rm-row" : ""}">
                        <td>${escapeHtml(r.rank)}</td>
                        <td>${escapeHtml(r.team)}</td>
                        <td>${escapeHtml(r.played)}</td>
                        <td>${escapeHtml(r.wdl)}</td>
                        <td>${escapeHtml(r.gd)}</td>
                        <td>${escapeHtml(r.pts)}</td>
                      </tr>
                    `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>
            `;
          } else if (c.type === "knockout" && Array.isArray(c.stages)) {
            detailHtml = `
              <div class="comp-stages">
                ${c.stages
                  .map(
                    (st) => `
                  <div class="comp-stage-step state-${escapeHtml(st.state)}">
                    <div class="stage-title">${st.state === "done" ? "✓ " : ""}${escapeHtml(st.label)}</div>
                    <div class="stage-sub">${escapeHtml(st.sub)}</div>
                  </div>
                `
                  )
                  .join("")}
              </div>
            `;
          }

          return `
            <article class="comp-card">
              <div style="display:grid;gap:10px;">
                <div class="comp-card-top">
                  <div>
                    <div class="comp-title-row">
                      <span class="comp-icon">${escapeHtml(c.icon)}</span>
                      <h3 class="comp-name">${escapeHtml(c.name)}</h3>
                    </div>
                    <div class="comp-name-en">${escapeHtml(c.nameEn)}</div>
                  </div>
                  <div class="comp-stat-right">
                    <div class="comp-headline-stat">${escapeHtml(c.headlineStat)}</div>
                    <span class="comp-badge tone-${escapeHtml(c.statusTone || "royal")}">${escapeHtml(c.statusBadge)}</span>
                  </div>
                </div>

                <div class="comp-record">${escapeHtml(c.record)}</div>

                <div class="comp-progress-wrap">
                  <div class="comp-progress-label">${escapeHtml(c.progressLabel)}</div>
                  <div class="comp-progress-track">
                    <div class="comp-progress-fill" style="width:${Number(c.progressPct) || 0}%"></div>
                  </div>
                </div>

                ${detailHtml}
                <p class="comp-note">${escapeHtml(c.note)}</p>
              </div>
              <div class="comp-next-step">⏭ ${escapeHtml(c.nextStep)}</div>
            </article>
          `;
        })
        .join("");
    }

    // 5.5 Club Status & Next Match Countdown
    const nextFixture = (clubStatus.upcomingFixtures || [])[0];
    if (nextFixture) {
      const banner = document.getElementById("nextMatchBanner");
      banner.classList.toggle("is-clickable", !!preview);
      banner.innerHTML = `
        <div class="next-match-info">
          <span class="badge-gold">下一场焦点战预告 · ${escapeHtml(nextFixture.tag)}</span>
          <h3>皇家马德里 vs ${escapeHtml(nextFixture.opponent)}</h3>
          <div class="next-match-meta">${escapeHtml(nextFixture.dateDisplay)} · ${escapeHtml(nextFixture.comp)} · ${escapeHtml(nextFixture.venue)}${preview ? " · 点击查看赛前前瞻预测 🔮" : ""}</div>
        </div>
        <div class="countdown-boxes" id="countdownBoxes">
          <div class="cd-box"><span class="cd-num" id="cdDays">--</span><span class="cd-unit">天</span></div>
          <div class="cd-box"><span class="cd-num" id="cdHours">--</span><span class="cd-unit">小时</span></div>
          <div class="cd-box"><span class="cd-num" id="cdMins">--</span><span class="cd-unit">分钟</span></div>
        </div>
      `;
      if (preview) {
        banner.onclick = openPreviewModal;
      }

      const updateCountdown = () => {
        const target = new Date(nextFixture.dateISO).getTime();
        const diff = Math.max(0, target - Date.now());
        const d = Math.floor(diff / 86400000);
        const h = Math.floor((diff % 86400000) / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const dEl = document.getElementById("cdDays");
        if (dEl) {
          dEl.textContent = String(d);
          document.getElementById("cdHours").textContent = String(h).padStart(2, "0");
          document.getElementById("cdMins").textContent = String(m).padStart(2, "0");
        }
        const homeCd = document.getElementById("homeNextCd");
        if (homeCd) {
          homeCd.textContent = diff > 0 ? `距开赛 ${d}天${h}时 ↗` : "赛前前瞻 ↗";
        }
      };
      updateCountdown();
      clearInterval(window._rmCdTimer);
      window._rmCdTimer = setInterval(updateCountdown, 30000);
    }

    // Team Leaders & Fixtures
    document.getElementById("teamLeadersList").innerHTML = (
      clubStatus.teamLeaders || []
    )
      .map(
        (l) => `
      <div class="leader-item">
        <div class="leader-top">
          <span class="leader-cat">${escapeHtml(l.category)}</span>
          <span class="leader-stat">${escapeHtml(l.stat)}</span>
        </div>
        <div class="leader-player">${escapeHtml(l.player)}</div>
        <div class="leader-detail">${escapeHtml(l.detail)}</div>
      </div>
    `
      )
      .join("");

    document.getElementById("upcomingFixturesList").innerHTML = (
      clubStatus.upcomingFixtures || []
    )
      .map(
        (f) => `
      <div class="fixture-item">
        <div>
          <div class="fixture-opp">vs ${escapeHtml(f.opponent)}</div>
          <div class="fixture-sub">${escapeHtml(f.dateDisplay)} · ${escapeHtml(f.comp)} · ${escapeHtml(f.venue)}</div>
        </div>
        <span class="fixture-tag">${escapeHtml(f.tag)}</span>
      </div>
    `
      )
      .join("");

    // Injuries
    document.getElementById("injuriesList").innerHTML = (
      clubStatus.injuries || []
    )
      .map(
        (inj) => `
      <div class="injury-item">
        <div class="injury-top">
          <span class="injury-player">${escapeHtml(inj.player)}</span>
          <span class="injury-status">${escapeHtml(inj.status)}</span>
        </div>
        <div class="injury-desc">${escapeHtml(inj.pos)} · ${escapeHtml(inj.injury)}</div>
        <div class="injury-return">⏱ ${escapeHtml(inj.expectedReturn)}</div>
      </div>
    `
      )
      .join("");

    // 6. News (strictly content-matched public news photos; never force unrelated fallback images)
    const PORTRAIT_SET = new Set([
      "assets/images/mbappe.jpg",
      "assets/images/bellingham.jpg",
      "assets/images/courtois.jpg",
      "assets/images/guler.jpg",
      "assets/images/vinicius.jpg",
      "assets/images/valverde.jpg",
      "assets/images/rodrygo.jpg",
      "assets/images/mourinho.jpg",
    ]);

    function resolveNewsCover(n) {
      const raw = (n.image || "").trim();
      if (raw && !PORTRAIT_SET.has(raw)) {
        return raw;
      }
      return "";
    }

    const newsList = clubStatus.latestNews || [];
    function openNewsModal(n) {
      if (!n) return;
      const modal = document.getElementById("newsModal");
      if (!modal) return;
      const cover = resolveNewsCover(n);
      document.getElementById("newsModalTag").textContent = n.tag || "皇马资讯详情";
      document.getElementById("newsModalTitle").textContent = n.title || "";
      document.getElementById("newsModalMeta").textContent =
        `${n.date || ""} · 来源：${n.source || "皇马动态追踪站"}`;

      const paragraphs =
        Array.isArray(n.detailParagraphs) && n.detailParagraphs.length
          ? n.detailParagraphs
          : [n.summary || ""];
      const keyPoints = Array.isArray(n.keyPoints) ? n.keyPoints : [];
      const fallbackSearch =
        "https://www.google.com/search?q=" +
        encodeURIComponent("Real Madrid " + (n.title || ""));
      const extUrl = n.sourceUrl || fallbackSearch;

      const bodyEl = document.getElementById("newsModalBody");
      bodyEl.innerHTML = `
        ${
          cover
            ? `
          <div class="news-modal-cover-wrap">
            <img class="news-modal-cover-img" src="${escapeHtml(cover)}" alt="${escapeHtml(n.title)}" referrerpolicy="no-referrer" onerror="this.closest('.news-modal-cover-wrap').remove()" />
          </div>
        `
            : ""
        }
        <p class="news-detail-lead">${escapeHtml(n.summary || "")}</p>
        <div class="news-detail-paragraphs">
          ${paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("")}
        </div>
        ${
          keyPoints.length
            ? `
          <div class="news-keypoints-box">
            <h4>📌 核心看点与后续影响</h4>
            <ul class="news-keypoints-list">
              ${keyPoints.map((kp) => `<li>${escapeHtml(kp)}</li>`).join("")}
            </ul>
          </div>
        `
            : ""
        }
        <div class="news-modal-actions">
          <a class="btn-source-link" href="${escapeHtml(extUrl)}" target="_blank" rel="noopener noreferrer">
            🔗 查看相关权威报道 ↗
          </a>
          <button type="button" class="btn-primary-gold" id="btnShareNewsDetail">
            📋 复制资讯摘要发微信
          </button>
        </div>
      `;

      const shareBtn = document.getElementById("btnShareNewsDetail");
      if (shareBtn) {
        shareBtn.onclick = () => {
          const text = `📰 【皇马资讯】${n.title}\n${n.summary}\n👉 查看完整内容与更多皇马动态：${window.location.href}`;
          copyText(text, "已复制资讯摘要与链接！快去微信粘贴分享吧 ⚽");
        };
      }
      modal.hidden = false;
    }

    const newsGridEl = document.getElementById("latestNewsGrid");
    newsGridEl.innerHTML = newsList
      .map((n, idx) => {
        const cover = resolveNewsCover(n);
        return `
      <article class="news-card" data-news-idx="${idx}">
        ${
          cover
            ? `
          <div class="news-cover-wrap">
            <img class="news-cover-img" src="${escapeHtml(cover)}" alt="${escapeHtml(n.title)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.closest('.news-cover-wrap').remove()" />
            <div class="news-cover-scrim"></div>
            <div class="news-cover-top">
              <span class="news-tag-float">${escapeHtml(n.tag)}</span>
              <span class="news-date-float">${escapeHtml(n.date)}</span>
            </div>
          </div>
        `
            : ""
        }
        <div class="news-card-content">
          <div>
            <div class="news-meta">
              ${cover ? "" : `<span class="news-tag">${escapeHtml(n.tag)}</span><span class="news-date">${escapeHtml(n.date)}</span>`}
              <span class="news-source">${cover ? "来源：" : "· "}${escapeHtml(n.source)}</span>
            </div>
            <h3 class="news-title">
              <button type="button" class="news-title-btn" data-news-idx="${idx}">${escapeHtml(n.title)}</button>
            </h3>
            <p class="news-summary">${escapeHtml(n.summary)}</p>
          </div>
          <div class="news-card-footer">
            <span class="news-read-more">阅读完整详情 &amp; 后续分析 →</span>
            <span>${Array.isArray(n.detailParagraphs) ? n.detailParagraphs.length + "段详解" : "详情"}</span>
          </div>
        </div>
      </article>
    `;
      })
      .join("");

    newsGridEl.querySelectorAll(".news-card").forEach((card) => {
      card.addEventListener("click", () => {
        const idx = Number(card.getAttribute("data-news-idx"));
        openNewsModal(newsList[idx]);
      });
    });

    // 6.5 Tactical Takes & Multi-Platform Commentary (抖音 / YouTube / 小红书 / Instagram)
    const takesList = clubStatus.tacticalTakes || [];
    const takesGrid = document.getElementById("tacticalTakesGrid");
    const platformBar = document.getElementById("tacticalPlatformBar");

    function platformStyle(plat) {
      if (plat === "YouTube") return { cls: "plat-youtube", btnCls: "btn-plat-yt", btnLabel: "▶ 去 YouTube 观看 ↗" };
      if (plat === "小红书") return { cls: "plat-xhs", btnCls: "btn-xhs", btnLabel: "📕 去小红书看原文 ↗" };
      if (plat === "Instagram") return { cls: "plat-instagram", btnCls: "btn-plat-ig", btnLabel: "📸 去 Instagram 观看 ↗" };
      return { cls: "plat-douyin", btnCls: "btn-douyin", btnLabel: "🎵 去抖音观看 ↗" };
    }

    function renderTacticalTakes(filterPlat) {
      if (!takesGrid) return;
      const filtered =
        filterPlat && filterPlat !== "all"
          ? takesList.filter((t) => t.platform === filterPlat)
          : takesList;
      if (!filtered.length) {
        takesGrid.innerHTML = `<p class="panel-subnote">该平台暂未收录点评，点击「全部平台」查看全部高赞锐评。</p>`;
        return;
      }
      takesGrid.innerHTML = filtered
        .map((t) => {
          const origIdx = takesList.indexOf(t);
          const ps = platformStyle(t.platform);
          return `
          <article class="tactical-card ${t.isFeatured ? "is-featured" : ""}">
            <div>
              <div class="tactical-top">
                <div class="tactical-platform-wrap">
                  <span class="platform-badge ${ps.cls}">${escapeHtml(t.platform || "抖音")}</span>
                  <span class="tactical-creator">${escapeHtml(t.creator || "")}</span>
                </div>
                <span class="tactical-topic">${escapeHtml(t.topic || "战术点评")}</span>
              </div>
              <h3 class="tactical-title">
                <button type="button" class="news-title-btn" data-take-idx="${origIdx}">${escapeHtml(t.title)}</button>
              </h3>
              ${t.quote ? `<blockquote class="tactical-quote">“${escapeHtml(t.quote)}”</blockquote>` : ""}
              <p class="tactical-summary">${escapeHtml(t.summary || "")}</p>
            </div>
            <div class="tactical-actions">
              ${
                t.url
                  ? `<a class="${ps.btnCls}" href="${escapeHtml(t.url)}" target="_blank" rel="noopener noreferrer">${ps.btnLabel}</a>`
                  : ""
              }
              <button type="button" class="btn-read-take" data-take-idx="${origIdx}">📖 展开观点精读</button>
              ${
                t.copyText
                  ? `<button type="button" class="btn-copy-kw" data-kw="${escapeHtml(t.copyText)}">📋 复制口令/搜索词</button>`
                  : ""
              }
            </div>
          </article>
        `;
        })
        .join("");

      takesGrid.querySelectorAll("[data-take-idx]").forEach((el) => {
        el.addEventListener("click", () => {
          const t = takesList[Number(el.getAttribute("data-take-idx"))];
          if (!t) return;
          openNewsModal({
            tag: `${t.platform || "多平台"} · ${t.topic || "战术锐评"}`,
            title: t.title,
            date: t.date || "精选点评",
            source: `${t.platform || ""} · ${t.creator || ""}`,
            summary: t.summary,
            detailParagraphs: t.detailParagraphs,
            keyPoints: t.keyPoints,
            sourceUrl: t.url,
            image: "",
          });
        });
      });

      takesGrid.querySelectorAll(".btn-copy-kw").forEach((btn) => {
        btn.addEventListener("click", () => {
          const kw = btn.getAttribute("data-kw") || "";
          copyText(kw, "已复制口令/搜索词，打开对应 App 即可直接观看！");
        });
      });
    }

    renderTacticalTakes("all");
    if (platformBar) {
      platformBar.querySelectorAll(".platform-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
          platformBar.querySelectorAll(".platform-tab").forEach((x) => x.classList.remove("active"));
          tab.classList.add("active");
          renderTacticalTakes(tab.getAttribute("data-platform"));
        });
      });
    }

    // 7. Classic Videos Archive
    const classicGrid = document.getElementById("classicVideosGrid");
    if (classicGrid) {
      const classicList = clubStatus.classicVideos || [];
      classicGrid.innerHTML = classicList
        .map(
          (v) => `
        <article class="classic-video-card">
          <div>
            <div class="classic-top">
              <span class="classic-tag">${escapeHtml(v.tag || "经典回顾")}</span>
              <span class="classic-era">${escapeHtml(v.era || "")}</span>
            </div>
            <h3 class="classic-title"><a href="${escapeHtml(v.douyinUrl || v.bilibiliUrl || "#")}" target="_blank" rel="noopener noreferrer">${escapeHtml(v.title)}</a></h3>
            <p class="classic-desc">${escapeHtml(v.desc)}</p>
          </div>
          <div class="classic-actions">
            ${
              v.douyinUrl
                ? `<a class="btn-douyin" href="${escapeHtml(v.douyinUrl)}" target="_blank" rel="noopener noreferrer">▶ 抖音看集锦</a>`
                : ""
            }
            ${
              v.bilibiliUrl
                ? `<a class="btn-bili" href="${escapeHtml(v.bilibiliUrl)}" target="_blank" rel="noopener noreferrer">📺 B站看高清</a>`
                : ""
            }
            ${
              v.searchKeyword
                ? `<button type="button" class="btn-copy-kw" data-kw="${escapeHtml(v.searchKeyword)}">📋 复制搜索词</button>`
                : ""
            }
          </div>
        </article>
      `
        )
        .join("");

      classicGrid.querySelectorAll(".btn-copy-kw").forEach((btn) => {
        btn.addEventListener("click", () => {
          const kw = btn.getAttribute("data-kw") || "";
          copyText(kw, `已复制「${kw}」，打开抖音或 B站 粘贴即可观看！`);
        });
      });
    }

    // 8. Dynamic Homepage Ordering (match-first vs club-first)
    const CLUB_ORDER = [
      "latest-news",
      "tactical-takes",
      "club-status",
      "competitions-overview",
      "classic-videos",
      "last-match",
      "highlights",
      "ratings-lineup",
      "photos-stats",
    ];
    const MATCH_ORDER = [
      "last-match",
      "highlights",
      "ratings-lineup",
      "photos-stats",
      "tactical-takes",
      "competitions-overview",
      "club-status",
      "latest-news",
      "classic-videos",
    ];

    function applyDisplayMode(mode) {
      const isClub = mode === "club";
      const order = isClub ? CLUB_ORDER : MATCH_ORDER;
      const mainEl = document.getElementById("top");
      if (mainEl) {
        let nonHeroIdx = 0;
        order.forEach((secId) => {
          const sec = document.getElementById(secId);
          if (!sec) return;
          mainEl.appendChild(sec);
          if (!sec.classList.contains("hero-section")) {
            sec.classList.toggle("section-alt", nonHeroIdx % 2 === 1);
            nonHeroIdx += 1;
          }
        });
      }

      // Reorder quick-nav pills to match section order
      const navInner = document.getElementById("quickNavInner");
      if (navInner) {
        const pills = Array.from(navInner.querySelectorAll(".nav-pill"));
        const rankMap = new Map(order.map((id, i) => [id, i]));
        pills.sort((a, b) => {
          const ra = rankMap.has(a.dataset.sec) ? rankMap.get(a.dataset.sec) : 99;
          const rb = rankMap.has(b.dataset.sec) ? rankMap.get(b.dataset.sec) : 99;
          return ra - rb;
        });
        pills.forEach((p, idx) => {
          p.classList.toggle("active", idx === 0);
          navInner.appendChild(p);
        });
      }

      // Update mode banner & match archive divider
      const strip = document.getElementById("modeBannerStrip");
      const badge = document.getElementById("modeBadgeText");
      const note = document.getElementById("modeBannerNote");
      const toggleBtn = document.getElementById("btnToggleDisplayMode");
      const archiveBanner = document.getElementById("matchArchiveBanner");
      if (strip && badge && note && toggleBtn) {
        strip.hidden = false;
        strip.classList.toggle("is-match-mode", !isClub);
        badge.textContent = isClub ? "📰 日常动态优先" : "🔥 新比赛战报置顶";
        note.textContent = isClub
          ? meta.modeNote ||
            "暂无新赛果，已将最新新闻、俱乐部动态、四线积分与历史经典集锦置顶，上一场战报已后置。"
          : meta.modeNote ||
            "检测到新比赛结束，本场比分、解说集锦与球员评分已自动置顶。";
        toggleBtn.textContent = isClub
          ? "切换到上一场战报优先"
          : "切换到日常动态优先";
        toggleBtn.onclick = () => {
          window._rmManualMode = isClub ? "match" : "club";
          applyDisplayMode(window._rmManualMode);
          window.scrollTo({ top: 0, behavior: "smooth" });
        };
      }
      if (archiveBanner) {
        archiveBanner.hidden = !isClub;
      }
    }

    const activeMode =
      window._rmManualMode ||
      (meta.displayMode === "club" ? "club" : "match");
    applyDisplayMode(activeMode);

    // Setup WeChat Share Modal content
    const shareModal = document.getElementById("shareModal");
    const shareTextarea = document.getElementById("shareTextarea");
    const openShareModal = () => {
      const url = window.location.href;
      const summary =
        meta.shareSummary ||
        `⚽ 皇马最新战报：${home.name} ${home.score}-${away.score} ${away.name}！${lastMatch.headline}`;
      shareTextarea.value = `${summary}\n👉 点开直接看集锦与评分：${url}`;
      shareModal.hidden = false;
    };

    document.getElementById("btnShareWechat").onclick = openShareModal;
    document.getElementById("btnFooterShare").onclick = openShareModal;
    document.getElementById("btnCopyShareText").onclick = () => {
      copyText(
        shareTextarea.value,
        "已复制战报与链接！快去微信粘贴分享吧 ⚽"
      );
      shareModal.hidden = true;
    };
  }

  // Modal Close Bindings
  document.addEventListener("DOMContentLoaded", () => {
    const shareModal = document.getElementById("shareModal");
    const photoModal = document.getElementById("photoModal");
    const previewModal = document.getElementById("previewModal");
    const newsModal = document.getElementById("newsModal");

    document.getElementById("btnCloseModal").addEventListener("click", () => {
      shareModal.hidden = true;
    });
    document.getElementById("btnClosePhoto").addEventListener("click", () => {
      photoModal.hidden = true;
    });
    document.getElementById("btnClosePreview").addEventListener("click", () => {
      previewModal.hidden = true;
    });
    if (document.getElementById("btnCloseNews")) {
      document.getElementById("btnCloseNews").addEventListener("click", () => {
        newsModal.hidden = true;
      });
    }
    [shareModal, photoModal, previewModal, newsModal].forEach((m) => {
      if (!m) return;
      m.addEventListener("click", (e) => {
        if (e.target === m) m.hidden = true;
      });
    });

    // Quick-nav active state
    const pills = document.querySelectorAll(".nav-pill");
    pills.forEach((p) => {
      p.addEventListener("click", () => {
        pills.forEach((x) => x.classList.remove("active"));
        p.classList.add("active");
      });
    });

    // 1. Instant render from embedded match-data.js (works on file:// & instant 0ms first paint)
    if (window.HALA_MADRID_DATA) {
      renderApp(window.HALA_MADRID_DATA);
    }

    // 2. Dynamic refresh from match-data.json over HTTP/HTTPS (bypasses browser/WeChat cache)
    if (window.location.protocol.startsWith("http")) {
      fetch("data/match-data.json?t=" + Date.now(), { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((freshData) => {
          if (freshData && freshData.lastMatch) {
            window.HALA_MADRID_DATA = freshData;
            renderApp(freshData);
          }
        })
        .catch(() => {});
    }
  });
})();
