import { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
} from 'react-native';
import { useAppStore } from '../../store/useAppStore';
import { DashboardBlocks } from '../../blocks/registry';
import { useIsMobileApp } from '../../utils/device';
import { theme } from '../../theme';

function useTimer(t, alarmMinutes) {
  const [e, setE] = useState({ time: '--:--:--', isOverdue: false });
  useEffect(() => {
    if (!t) {
      setE({ time: '--:--:--', isOverdue: false });
      return;
    }
    const u = () => {
      const d = Math.max(0, Date.now() - new Date(t).getTime());
      const h = Math.floor(d / 3600000);
      const m = Math.floor((d % 3600000) / 60000);
      const s = Math.floor((d % 60000) / 1000);
      const time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      const isOverdue = Boolean(alarmMinutes && d >= alarmMinutes * 60000);
      setE({ time, isOverdue });
    };
    u();
    const i = setInterval(u, 1000);
    return () => clearInterval(i);
  }, [t, alarmMinutes]);
  return e;
}

function playAlarmSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.5);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.8, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  } catch (_) {
    /* ignore */
  }
}

function getDipNames(feedBait) {
  if (!feedBait) return [];
  if (Array.isArray(feedBait.dips) && feedBait.dips.length > 0) {
    return feedBait.dips.map((d) => d.name).filter(Boolean);
  }
  return feedBait.dipName ? [feedBait.dipName] : [];
}

function formatFeedBaitSummary(feedBait) {
  if (!feedBait) return '';
  const dips = getDipNames(feedBait);
  const parts = [];
  if (feedBait.baitName) parts.push(feedBait.baitName);
  if (dips.length > 0) parts.push(dips.join(' + '));
  return parts.join(' • ');
}

function toTimeHHMM(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function applyTimeHHMM(baseIso, hhmm) {
  const match = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
  if (!match) return baseIso || new Date().toISOString();
  const h = Math.min(23, Math.max(0, parseInt(match[1], 10)));
  const m = Math.min(59, Math.max(0, parseInt(match[2], 10)));
  const d = baseIso ? new Date(baseIso) : new Date();
  if (isNaN(d.getTime())) return new Date().toISOString();
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

function Badge({ label, color }) {
  return (
    <View style={[s.badge, { backgroundColor: color }]}>
      <Text style={s.badgeText}>{label}</Text>
    </View>
  );
}

function CastCard({
  cast,
  settings,
  expanded,
  onToggle,
  onCatch,
  onStop,
  onDiscard,
  onSetAlarm,
  onEdit,
}) {
  const alarmMins = cast.alarmMinutes || null;
  const timer = useTimer(cast.isActive ? cast.castTime : null, alarmMins);
  const presentations = cast.presentations || [];
  const hooks = cast.hooks || [];

  const setup = cast.setupId
    ? (settings.equipment.setups || []).find((su) => su.id === cast.setupId)
    : null;
  const resolvedRodId = cast.rodId || setup?.rodId || null;
  const resolvedReelId = cast.reelId || setup?.reelId || null;
  const rodEquip = resolvedRodId
    ? (settings.equipment.rods || []).find((r) => r.id === resolvedRodId)
    : null;
  const reelEquip = resolvedReelId
    ? (settings.equipment.reels || []).find((r) => r.id === resolvedReelId)
    : null;

  const [alarmInput, setAlarmInput] = useState(alarmMins ? String(alarmMins) : '');

  useEffect(() => {
    setAlarmInput(alarmMins ? String(alarmMins) : '');
  }, [alarmMins]);

  useEffect(() => {
    if (timer.isOverdue && cast.isActive) {
      playAlarmSound();
    }
  }, [timer.isOverdue, cast.isActive]);

  const feedDips = getDipNames(cast.feedBait);
  const hasRigDetails = Boolean(hooks.length > 0 || cast.feedBait);

  const subtitleParts = [];
  if (setup) {
    subtitleParts.push(setup.name);
  } else if (rodEquip) {
    subtitleParts.push(rodEquip.name);
  }
  const feedSummary = formatFeedBaitSummary(cast.feedBait);
  if (feedSummary) subtitleParts.push(feedSummary);
  const summaryFloaties = hooks
    .flatMap((h) => h.floaties || [])
    .map((f) => f.typeName)
    .filter(Boolean);
  if (summaryFloaties.length > 0) subtitleParts.push(summaryFloaties.join(' + '));

  return (
    <View style={[s.castCard, expanded && s.castCardExpanded]}>
      <TouchableOpacity
        onPress={onToggle}
        activeOpacity={0.9}
        style={[s.castHeader, !expanded && s.castHeaderCollapsed]}
      >
        <View style={s.castHeaderLeft}>
          <Text style={s.castIcon}>🎣</Text>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.castTitle} numberOfLines={1}>
              {cast.label}
            </Text>
            {!expanded && subtitleParts.length > 0 && (
              <Text style={s.castSubtitle} numberOfLines={1}>
                {subtitleParts.join(' • ')}
              </Text>
            )}
          </View>
        </View>
        <View style={s.castHeaderCenter}>
          {cast.isActive &&
            (timer.isOverdue ? (
              <Badge label="REEL IN" color="#b71c1c" />
            ) : (
              <Badge label="IN WATER" color="#2e7d32" />
            ))}
          {cast.isActive && !expanded && (
            <Text style={[s.timerInline, timer.isOverdue && s.timerOverdue]}>{timer.time}</Text>
          )}
        </View>
        <View style={s.castHeaderRight}>
          {!expanded && (
            <>
              <TouchableOpacity
                style={[s.headerActionBtn, s.headerEditBtn]}
                onPress={(e) => {
                  if (e?.stopPropagation) e.stopPropagation();
                  onEdit();
                }}
                activeOpacity={0.8}
              >
                <Text style={s.headerActionText}>✎</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.headerActionBtn, s.headerCatchBtn]}
                onPress={(e) => {
                  if (e?.stopPropagation) e.stopPropagation();
                  onCatch();
                }}
                activeOpacity={0.8}
              >
                <Text style={s.headerActionText}>🐟</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.headerActionBtn, s.headerStopBtn]}
                onPress={(e) => {
                  if (e?.stopPropagation) e.stopPropagation();
                  onStop();
                }}
                activeOpacity={0.8}
              >
                <Text style={s.headerActionText}>⏹</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </TouchableOpacity>

      {expanded && (
        <>
          {cast.isActive && (
            <View style={[s.timerBlock, timer.isOverdue && s.timerBlockOverdue]}>
              <Text style={s.timerLabel}>Time in water</Text>
              <Text style={[s.timerValue, timer.isOverdue && s.timerValueOverdue]}>
                {timer.time}
              </Text>
            </View>
          )}

          {cast.isActive && (
            <View style={s.alarmSection}>
              <Text style={s.alarmLabel}>Recast Alarm</Text>
              <View style={s.alarmRow}>
                <TextInput
                  style={s.alarmInput}
                  keyboardType="numeric"
                  inputMode="numeric"
                  placeholder="Min"
                  placeholderTextColor="#607d8b"
                  value={alarmInput}
                  onChangeText={setAlarmInput}
                />
                <TouchableOpacity
                  style={s.alarmBtn}
                  onPress={() => {
                    const m = parseInt(alarmInput, 10);
                    onSetAlarm(!isNaN(m) && m > 0 ? m : null);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={s.alarmBtnText}>{alarmMins ? 'Update Alarm' : 'Set Alarm'}</Text>
                </TouchableOpacity>
                {alarmMins && (
                  <TouchableOpacity
                    style={[s.alarmBtn, s.alarmBtnClear]}
                    onPress={() => {
                      setAlarmInput('');
                      onSetAlarm(null);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={s.alarmBtnText}>Clear</Text>
                  </TouchableOpacity>
                )}
              </View>
              {alarmMins && (
                <Text style={s.alarmInfo}>
                  Alarm set for {alarmMins} minute{alarmMins > 1 ? 's' : ''}
                </Text>
              )}
            </View>
          )}

          <View style={s.castBody}>
            <View style={s.castRow}>
              <View style={s.castInfo}>
                {setup && (
                  <Text style={s.castInfoLabel}>
                    Setup: <Text style={s.castInfoValue}>{setup.name}</Text>
                  </Text>
                )}
                {rodEquip && (
                  <Text style={s.castInfoLabel}>
                    Rod: <Text style={s.castInfoValue}>{rodEquip.name}</Text>
                  </Text>
                )}
                {reelEquip && (
                  <Text style={s.castInfoLabel}>
                    Reel: <Text style={s.castInfoValue}>{reelEquip.name}</Text>
                  </Text>
                )}
                {setup?.lineThickness && (
                  <Text style={s.castInfoLabel}>
                    Line:{' '}
                    <Text style={s.castInfoValue}>
                      {setup.lineThickness}
                      {setup.lineType ? ` ${setup.lineType}` : ''}
                    </Text>
                  </Text>
                )}
                {presentations.length > 0 && (
                  <Text style={s.castInfoLabel}>
                    Style: <Text style={s.castInfoValue}>{presentations.join(', ')}</Text>
                  </Text>
                )}
                {!setup && !rodEquip && !reelEquip && presentations.length === 0 && !hasRigDetails && (
                  <Text style={s.noDetailsHint}>
                    Quick cast — tap "+ Add Details" below to attach a rod, dips, bait, or hooks.
                  </Text>
                )}
              </View>
            </View>

            {hasRigDetails && (
              <View style={s.hooksSection}>
                <Text style={s.hooksTitle}>Bait, Dips & Hooks</Text>
                {cast.feedBait?.baitName && (
                  <View style={s.hookRow}>
                    <Text style={s.hookLabel}>Feed</Text>
                    <Text style={s.hookValue}>{cast.feedBait.baitName}</Text>
                  </View>
                )}
                {feedDips.length > 0 && (
                  <View style={s.hookRow}>
                    <Text style={s.hookLabel}>Dips</Text>
                    <Text style={s.hookValue}>{feedDips.join(' + ')}</Text>
                  </View>
                )}
                {hooks.map((h, i) => (
                  <View key={i} style={s.hookRow}>
                    <Text style={s.hookLabel}>Hook {i + 1}</Text>
                    <Text style={s.hookValue}>
                      {h.floaties?.length > 0
                        ? h.floaties.map((f) => f.typeName || 'Floatie').join(' + ')
                        : 'Bare / no floaties'}
                      {h.hairRigged ? ' • Hair rigged' : ''}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            <View style={s.actionRow}>
              <TouchableOpacity
                style={[s.actionBtn, s.catchBtn]}
                onPress={onCatch}
                activeOpacity={0.8}
              >
                <Text style={s.catchBtnText}>I CAUGHT A FISH!</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.actionBtn, s.stopBtn]}
                onPress={onStop}
                activeOpacity={0.8}
              >
                <Text style={s.stopBtnText}>NO ACTION / STOP</Text>
              </TouchableOpacity>
            </View>

            <View style={s.castFooter}>
              <TouchableOpacity onPress={onEdit} activeOpacity={0.8}>
                <Text style={[s.footerText, s.footerEdit]}>
                  {hasRigDetails || setup || rodEquip ? 'Edit Details' : '+ Add Details'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onDiscard} activeOpacity={0.8}>
                <Text style={[s.footerText, s.footerDanger]}>Discard Cast</Text>
              </TouchableOpacity>
            </View>
          </View>
        </>
      )}
    </View>
  );
}

function SimpleSelect({ value, onChange, options, placeholder }) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  return (
    <View style={{ flex: 1 }}>
      <TouchableOpacity style={s.selectField} onPress={() => setOpen(!open)} activeOpacity={0.8}>
        <Text style={s.selectText} numberOfLines={1}>
          {selected ? selected.label : placeholder || 'Select...'}
        </Text>
        <Text style={s.selectArrow}>{open ? '▲' : '▼'}</Text>
      </TouchableOpacity>
      {open && (
        <View style={s.selectDropdown}>
          {options.map((o) => (
            <TouchableOpacity
              key={o.value}
              style={[s.selectOption, value === o.value && s.selectOptionActive]}
              onPress={() => {
                onChange(o.value);
                setOpen(false);
              }}
              activeOpacity={0.8}
            >
              <Text style={[s.selectOptionText, value === o.value && s.selectOptionTextActive]}>
                {o.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

export default function DashboardScreen() {
  const casts = useAppStore((st) => st.casts);
  const logs = useAppStore((st) => st.logs);
  const settings = useAppStore((st) => st.settings);
  const startCast = useAppStore((st) => st.startCast);
  const stageCast = useAppStore((st) => st.stageCast);
  const launchStagedCast = useAppStore((st) => st.launchStagedCast);
  const updateCast = useAppStore((st) => st.updateCast);
  const cancelCast = useAppStore((st) => st.cancelCast);
  const stopCast = useAppStore((st) => st.stopCast);
  const recast = useAppStore((st) => st.recast);
  const logCatch = useAppStore((st) => st.logCatch);
  const setCastAlarm = useAppStore((st) => st.setCastAlarm);
  const addSetup = useAppStore((st) => st.addSetup);
  const updateLog = useAppStore((st) => st.updateLog);
  const removeLog = useAppStore((st) => st.removeLog);

  const isMobileApp = useIsMobileApp();
  const scrollRef = useRef(null);
  const blockPrefs = settings.blocks || { weather: true, 'ai-assistant': true };
  const visibleBlocks = DashboardBlocks.filter((b) => blockPrefs[b.id] !== false);
  const [expandedId, setExpandedId] = useState(null);
  const [showDrawer, setShowDrawer] = useState(false);
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [editCastId, setEditCastId] = useState(null);
  const [editLogId, setEditLogId] = useState(null);
  const [isStaging, setIsStaging] = useState(false);
  const [timeInputs, setTimeInputs] = useState({ start: '', end: '' });
  const [editLogOutcome, setEditLogOutcome] = useState({
    type: 'no-action',
    species: '',
    weight: '',
    length: '',
  });
  const [catchCastId, setCatchCastId] = useState(null);
  const [catchWeight, setCatchWeight] = useState('');
  const [catchLength, setCatchLength] = useState('');
  const [catchSpecies, setCatchSpecies] = useState('');

  const [form, setForm] = useState({
    label: '',
    setupId: '',
    rodId: '',
    presentations: [],
  });
  const [hooks, setHooks] = useState([{ floaties: [{ typeId: '' }], hairRigged: false }]);
  const [feedBait, setFeedBait] = useState({ baitId: '', dipIds: [] });
  const [showQuickSetup, setShowQuickSetup] = useState(false);
  const [quickSetup, setQuickSetup] = useState({
    name: '',
    rodId: '',
    reelId: '',
    lineThickness: '',
    lineType: '',
  });

  const savedSetups = settings.equipment?.setups || [];
  const equipmentRods = settings.equipment?.rods || [];
  const activeCasts = casts.filter((c) => c.isActive);
  const stagedCasts = casts.filter((c) => !c.isActive);

  const DASH_PENDING_SCAN_KEY = 'herefishy_dash_pending_scan';
  const DASH_PENDING_IMG_ID = 'dash-pending-scan-image';

  useEffect(() => {
    let active = true;
    try {
      const raw = window.sessionStorage?.getItem(DASH_PENDING_SCAN_KEY);
      if (!raw) return;
      const pending = JSON.parse(raw);
      getTackleImage(DASH_PENDING_IMG_ID)
        .then((dataUrl) => {
          if (!active || !dataUrl) return;
          setScanState({
            visible: true,
            imageDataUrl: dataUrl,
            detectedItems: pending.detectedItems || [],
            scanMessage: pending.scanMessage || 'Restored captured photo.',
            scanning: false,
            statusStep: '',
            error: '',
          });
        })
        .catch(() => { });
    } catch (_) {
      /* ignore */
    }
    return () => {
      active = false;
    };
  }, []);

  const clearDashPendingScan = () => {
    try {
      window.sessionStorage?.removeItem(DASH_PENDING_SCAN_KEY);
    } catch (_) {
      /* ignore */
    }
    deleteTackleImage(DASH_PENDING_IMG_ID).catch(() => { });
  };

  const openDashCamera = () => {
    setScanState((prev) => ({ ...prev, statusStep: 'Opening camera…', error: '' }));
    if (scanInputRef.current) {
      scanInputRef.current.value = '';
      scanInputRef.current.click();
    }
  };

  const handleSnapTacklePress = () => {
    const aiCfg = settings.ai || {};
    const hasAi =
      aiCfg.provider === 'custom'
        ? Boolean((aiCfg.baseUrl || '').trim())
        : Boolean((aiCfg.apiKey || '').trim());
    if (!hasAi && !settings.aiPromptSilenced) {
      setShowAiPrompt(true);
      return;
    }
    openDashCamera();
  };

  const handleDashFileSelected = async (e) => {
    const inputEl = e.target;
    const file = inputEl?.files?.[0];
    if (!file) {
      setScanState((prev) => ({
        ...prev,
        statusStep: '',
        error: 'Camera cancelled or no photo was returned.',
      }));
      if (inputEl) inputEl.value = '';
      return;
    }
    try {
      setScanState((prev) => ({ ...prev, statusStep: 'Compressing photo…', error: '' }));
      const compressed = await compressImageFile(file, { maxWidth: 800, maxBytes: 150 * 1024 });
      if (inputEl) inputEl.value = '';

      await saveTackleImage(DASH_PENDING_IMG_ID, compressed.dataUrl);
      try {
        window.sessionStorage?.setItem(
          DASH_PENDING_SCAN_KEY,
          JSON.stringify({ detectedItems: [], scanMessage: 'Photo ready to review.' })
        );
      } catch (_) {
        /* ignore */
      }

      setScanState((prev) => ({
        ...prev,
        visible: true,
        imageDataUrl: compressed.dataUrl,
        detectedItems: [],
        scanMessage: 'Scanning label…',
        scanning: true,
        statusStep: '',
        error: '',
      }));

      const scanRes = await scanTackleImage(compressed.dataUrl);
      try {
        window.sessionStorage?.setItem(
          DASH_PENDING_SCAN_KEY,
          JSON.stringify({
            detectedItems: scanRes.items || [],
            scanMessage: scanRes.message || '',
          })
        );
      } catch (_) {
        /* ignore */
      }

      setScanState((prev) => ({
        ...prev,
        detectedItems: scanRes.items || [],
        scanMessage: scanRes.message || '',
        scanning: false,
      }));
    } catch (err) {
      if (inputEl) inputEl.value = '';
      setScanState((prev) => ({
        ...prev,
        visible: false,
        scanning: false,
        statusStep: '',
        error: err?.message || 'Could not process selected photo.',
      }));
    }
  };

  const handleSaveDashScannedItems = async (items) => {
    let imageId = null;
    if (scanState.imageDataUrl) {
      imageId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      await saveTackleImage(imageId, scanState.imageDataUrl);
    }
    items.forEach((item) => {
      addTackleItem({
        ...item,
        imageId,
        inStock: true,
      });
    });
    clearDashPendingScan();
    setScanState((prev) => ({
      ...prev,
      visible: false,
      imageDataUrl: null,
      detectedItems: [],
      statusStep: '',
      error: '',
    }));
  };

  const toggleExpand = useCallback((id) => setExpandedId((p) => (p === id ? null : id)), []);

  const getNextCastLabel = () => {
    const existing = new Set(activeCasts.map((c) => (c.label || '').toLowerCase()));
    let n = 1;
    while (existing.has(`cast ${n}`)) {
      n += 1;
    }
    return `Cast ${n}`;
  };

  const formatDuration = (start, end) => {
    const d = Math.max(0, new Date(end).getTime() - new Date(start).getTime());
    const h = Math.floor(d / 3600000);
    const m = Math.floor((d % 3600000) / 60000);
    const sec = Math.floor((d % 60000) / 1000);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  // ---- 1-Tap Quick Cast ----
  const handleQuickCast = (setup = null) => {
    const label = getNextCastLabel();
    if (setup) {
      const lastForSetup = logs
        .slice()
        .reverse()
        .find((l) => l.setupId === setup.id);
      startCast({
        label,
        setupId: setup.id,
        rodId: setup.rodId || null,
        reelId: setup.reelId || null,
        presentations: lastForSetup?.presentations || [],
        hooks: lastForSetup?.hooks || [],
        feedBait: lastForSetup?.feedBait || null,
      });
      return;
    }
    startCast({
      label,
      setupId: null,
      rodId: null,
      reelId: null,
      presentations: [],
      hooks: [],
      feedBait: null,
    });
  };

  const togglePresentation = (name) => {
    setForm((f) => ({
      ...f,
      presentations: f.presentations.includes(name)
        ? f.presentations.filter((n) => n !== name)
        : [...f.presentations, name],
    }));
  };

  const toggleDip = (dipId) => {
    setFeedBait((fb) => ({
      ...fb,
      dipIds: fb.dipIds.includes(dipId)
        ? fb.dipIds.filter((id) => id !== dipId)
        : [...fb.dipIds, dipId],
    }));
  };

  const updateHook = (idx, key, val) => {
    setHooks((h) => h.map((hook, i) => (i === idx ? { ...hook, [key]: val } : hook)));
  };

  const addHook = () => setHooks((h) => [...h, { floaties: [{ typeId: '' }], hairRigged: false }]);
  const removeHook = (idx) => setHooks((h) => h.filter((_, i) => i !== idx));

  const setFloatieCount = (idx, count) => {
    const n = Math.max(1, Math.min(3, parseInt(count, 10) || 1));
    setHooks((h) =>
      h.map((hook, i) => {
        if (i !== idx) return hook;
        const current = hook.floaties || [{ typeId: '' }];
        const firstType = current[0]?.typeId || '';
        const next = current.slice(0, n);
        while (next.length < n) next.push({ typeId: firstType });
        return { ...hook, floaties: next };
      })
    );
  };

  const updateFloatieType = (hookIdx, floatieIdx, typeId) => {
    setHooks((h) =>
      h.map((hook, i) => {
        if (i !== hookIdx) return hook;
        const next = hook.floaties.map((f, fi) => (fi === floatieIdx ? { ...f, typeId } : f));
        return { ...hook, floaties: next };
      })
    );
  };

  const handleQuickAddSetup = () => {
    if (!quickSetup.name.trim() || !quickSetup.rodId || !quickSetup.reelId) return;
    const newSetupId = addSetup({
      name: quickSetup.name.trim(),
      rodId: quickSetup.rodId,
      reelId: quickSetup.reelId,
      lineThickness: quickSetup.lineThickness.trim() || undefined,
      lineType: quickSetup.lineType.trim() || undefined,
    });
    setForm((f) => ({
      ...f,
      setupId: newSetupId,
      rodId: quickSetup.rodId,
    }));
    setQuickSetup({ name: '', rodId: '', reelId: '', lineThickness: '', lineType: '' });
    setShowQuickSetup(false);
  };

  const handleCatch = (castId) => {
    setCatchCastId(castId);
    setCatchWeight('');
    setCatchLength('');
    setCatchSpecies('');
  };

  const confirmCatch = () => {
    if (!catchCastId) return;
    const parsedWeight = catchWeight ? parseFloat(catchWeight) : null;
    const parsedLength = catchLength ? parseFloat(catchLength) : null;
    logCatch(
      catchCastId,
      catchSpecies.trim() || null,
      parsedWeight && !isNaN(parsedWeight) ? parsedWeight : null,
      parsedLength && !isNaN(parsedLength) ? parsedLength : null
    );
    if (expandedId === catchCastId) setExpandedId(null);
    if (editCastId === catchCastId) resetDrawer();
    setCatchCastId(null);
    setCatchWeight('');
    setCatchLength('');
    setCatchSpecies('');
  };

  const pastSpecies = Array.from(
    new Set(
      logs
        .slice()
        .reverse()
        .map((l) => (l.species || '').trim())
        .filter(Boolean)
    )
  );
  const speciesQuery = catchSpecies.trim().toLowerCase();
  const speciesSuggestions = pastSpecies
    .filter((sp) => !speciesQuery || sp.toLowerCase().includes(speciesQuery))
    .filter((sp) => sp.toLowerCase() !== speciesQuery)
    .slice(0, 6);

  const recentLogs = logs.slice().reverse().slice(0, 10);

  const openStageModal = () => {
    setForm({ label: '', setupId: '', rodId: '', presentations: [] });
    setHooks([{ floaties: [{ typeId: '' }], hairRigged: false }]);
    setFeedBait({ baitId: '', dipIds: [] });
    setTimeInputs({ start: '', end: '' });
    setEditCastId(null);
    setEditLogId(null);
    setIsStaging(true);
    setShowDrawer(true);
  };

  const openEditDrawer = (castId) => {
    const cast = casts.find((c) => c.id === castId);
    if (!cast) return;
    const setup = cast.setupId ? savedSetups.find((su) => su.id === cast.setupId) : null;
    setForm({
      label: cast.label || '',
      setupId: cast.setupId || '',
      rodId: cast.rodId || setup?.rodId || '',
      presentations: cast.presentations || [],
    });
    const castHooks = cast.hooks || [];
    setHooks(
      castHooks.length > 0
        ? castHooks.map((h) => ({
          floaties:
            (h.floaties || []).length > 0
              ? h.floaties.map((f) => ({ typeId: f.typeId || '' }))
              : [{ typeId: '' }],
          hairRigged: Boolean(h.hairRigged),
        }))
        : [{ floaties: [{ typeId: '' }], hairRigged: false }]
    );
    const existingDipIds = Array.isArray(cast.feedBait?.dips)
      ? cast.feedBait.dips.map((d) => d.id).filter(Boolean)
      : cast.feedBait?.dipId
        ? [cast.feedBait.dipId]
        : [];
    setFeedBait({
      baitId: cast.feedBait?.baitId || '',
      dipIds: existingDipIds,
    });
    setIsStaging(false);
    setTimeInputs({ start: toTimeHHMM(cast.castTime), end: '' });
    setEditLogId(null);
    setEditCastId(castId);
    setShowDrawer(true);
    setShowMoreDetails(castHooks.length > 0 || (cast.presentations || []).length > 0);
    setShowQuickSetup(false);
    scrollRef.current?.scrollTo?.({ y: 0, animated: true });
  };

  const openEditLogDrawer = (log) => {
    const setup = log.setupId ? savedSetups.find((su) => su.id === log.setupId) : null;
    setForm({
      label: log.castLabel || log.rodName || '',
      setupId: log.setupId || '',
      rodId: log.rodId || setup?.rodId || '',
      presentations: log.presentations || [],
    });
    const logHooks = log.hooks || [];
    setHooks(
      logHooks.length > 0
        ? logHooks.map((h) => ({
          floaties:
            (h.floaties || []).length > 0
              ? h.floaties.map((f) => ({ typeId: f.typeId || '' }))
              : [{ typeId: '' }],
          hairRigged: Boolean(h.hairRigged),
        }))
        : [{ floaties: [{ typeId: '' }], hairRigged: false }]
    );
    const existingDipIds = Array.isArray(log.feedBait?.dips)
      ? log.feedBait.dips.map((d) => d.id).filter(Boolean)
      : log.feedBait?.dipId
        ? [log.feedBait.dipId]
        : [];
    setFeedBait({
      baitId: log.feedBait?.baitId || '',
      dipIds: existingDipIds,
    });
    setEditLogOutcome({
      type: log.type === 'catch' ? 'catch' : 'no-action',
      species: log.species || '',
      weight: log.weight != null ? String(log.weight) : '',
      length: log.length != null ? String(log.length) : '',
    });
    setIsStaging(false);
    setTimeInputs({
      start: toTimeHHMM(log.castTime),
      end: toTimeHHMM(log.timestamp),
    });
    setEditCastId(null);
    setEditLogId(log.id);
    setShowDrawer(true);
    setShowMoreDetails(logHooks.length > 0 || (log.presentations || []).length > 0);
    setShowQuickSetup(false);
    scrollRef.current?.scrollTo?.({ y: 0, animated: true });
  };

  const resetDrawer = () => {
    setForm({ label: '', setupId: '', rodId: '', presentations: [] });
    setHooks([{ floaties: [{ typeId: '' }], hairRigged: false }]);
    setFeedBait({ baitId: '', dipIds: [] });
    setQuickSetup({ name: '', rodId: '', reelId: '', lineThickness: '', lineType: '' });
    setEditCastId(null);
    setEditLogId(null);
    setIsStaging(false);
    setTimeInputs({ start: '', end: '' });
    setEditLogOutcome({ type: 'no-action', species: '', weight: '', length: '' });
    setShowDrawer(false);
    setShowMoreDetails(false);
    setShowQuickSetup(false);
  };

  const buildCastPayload = (fallbackLabel) => {
    const selectedSetup = savedSetups.find((su) => su.id === form.setupId) || null;
    const resolvedRodId = form.rodId || selectedSetup?.rodId || null;
    const resolvedReelId = selectedSetup?.reelId || null;

    const hookPayload = hooks
      .map((h) => {
        const selectedFloaties = (h.floaties || [])
          .filter((f) => f.typeId)
          .map((f) => ({
            ...f,
            typeName:
              (settings.floatieTypes || []).find((t) => t.id === f.typeId)?.name || 'Floatie',
          }));
        return {
          ...h,
          floaties: selectedFloaties,
        };
      })
      .filter((h) => h.floaties.length > 0 || h.hairRigged);

    const selectedDips = (feedBait.dipIds || [])
      .map((id) => (settings.dips || []).find((d) => d.id === id))
      .filter(Boolean)
      .map((d) => ({ id: d.id, name: d.name }));

    const feedBaitPayload =
      feedBait.baitId || selectedDips.length > 0
        ? {
          baitId: feedBait.baitId || null,
          baitName: feedBait.baitId
            ? (settings.baits || []).find((b) => b.id === feedBait.baitId)?.name || 'Feed'
            : null,
          dips: selectedDips,
        }
        : null;

    return {
      label: form.label.trim() || fallbackLabel,
      setupId: form.setupId || null,
      rodId: resolvedRodId,
      reelId: resolvedReelId,
      presentations: form.presentations,
      hooks: hookPayload,
      feedBait: feedBaitPayload,
    };
  };

  const handleSaveDetailsOnly = () => {
    if (!editCastId) return;
    const existing = casts.find((c) => c.id === editCastId);
    const payload = buildCastPayload(existing?.label || 'Cast');
    if (existing?.isActive && timeInputs.start.trim()) {
      payload.castTime = applyTimeHHMM(existing.castTime, timeInputs.start);
    }
    updateCast(editCastId, payload);
    resetDrawer();
  };

  const handleSaveAndRecast = () => {
    if (!editCastId) return;
    const existing = casts.find((c) => c.id === editCastId);
    updateCast(editCastId, buildCastPayload(existing?.label || 'Cast'));
    recast(editCastId);
    resetDrawer();
  };

  const handleSaveStaged = (castImmediately = false) => {
    const payload = buildCastPayload(getNextCastLabel());
    if (castImmediately) {
      startCast(payload);
    } else {
      stageCast(payload);
    }
    resetDrawer();
  };

  const handleSaveLogChanges = (alsoCastAgain = false) => {
    if (!editLogId) return;
    const existing = logs.find((l) => l.id === editLogId);
    const payload = buildCastPayload(existing?.castLabel || existing?.rodName || 'Cast');
    const isCatch = editLogOutcome.type === 'catch';
    const parsedWeight = editLogOutcome.weight ? parseFloat(editLogOutcome.weight) : null;
    const parsedLength = editLogOutcome.length ? parseFloat(editLogOutcome.length) : null;
    const nextCastTime = timeInputs.start.trim()
      ? applyTimeHHMM(existing?.castTime || existing?.timestamp, timeInputs.start)
      : existing?.castTime;
    const nextTimestamp = timeInputs.end.trim()
      ? applyTimeHHMM(existing?.timestamp, timeInputs.end)
      : existing?.timestamp;
    updateLog(editLogId, {
      castLabel: payload.label,
      setupId: payload.setupId,
      rodId: payload.rodId,
      reelId: payload.reelId,
      presentations: payload.presentations,
      hooks: payload.hooks,
      feedBait: payload.feedBait,
      castTime: nextCastTime,
      timestamp: nextTimestamp,
      type: isCatch ? 'catch' : 'no-action',
      species: isCatch ? editLogOutcome.species.trim() || null : null,
      weight: isCatch && !isNaN(parsedWeight) ? parsedWeight : null,
      length: isCatch && !isNaN(parsedLength) ? parsedLength : null,
    });
    if (alsoCastAgain) {
      startCast({
        ...payload,
        label: getNextCastLabel(),
      });
    }
    resetDrawer();
  };

  return (
    <>
      <ScrollView ref={scrollRef} contentContainerStyle={s.pageContainer}>
        <View style={[s.layoutGrid, !isMobileApp && s.layoutGridWide]}>
          <View style={s.mainColumn}>
            <View style={s.headerRow}>
              <Text style={s.pageTitle}>Dashboard</Text>
              <View style={s.profileIcon}>
                <Text style={s.profileIconText}>🎣</Text>
              </View>
            </View>

            {/* 1-Tap Cast Bar */}
            <View style={s.quickCastBar}>
              <TouchableOpacity
                style={s.quickCastPrimaryBtn}
                onPress={() => handleQuickCast()}
                activeOpacity={0.85}
              >
                <Text style={s.quickCastPrimaryText}>Cast</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.stageCastBtn}
                onPress={openStageModal}
                activeOpacity={0.85}
              >
                <Text style={s.stageCastBtnText}>+ Stage</Text>
              </TouchableOpacity>
            </View>

            {stagedCasts.length > 0 && (
              <View style={s.setupChipsSection}>
                <Text style={s.setupChipsLabel}>STAGED (READY TO CAST)</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={s.setupChipsRow}
                >
                  {stagedCasts.map((sc) => (
                    <View key={sc.id} style={s.stagedChip}>
                      <TouchableOpacity onPress={() => launchStagedCast(sc.id)} activeOpacity={0.8}>
                        <Text style={s.stagedChipCastText}>▶ Cast {sc.label}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => openEditDrawer(sc.id)} activeOpacity={0.8}>
                        <Text style={s.stagedChipEditText}>✎</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => cancelCast(sc.id)} activeOpacity={0.8}>
                        <Text style={s.stagedChipDelText}>×</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}

            {savedSetups.length > 0 && (
              <View style={s.setupChipsSection}>
                <Text style={s.setupChipsLabel}>1-TAP CAST SAVED SETUP</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={s.setupChipsRow}
                >
                  {savedSetups.map((su) => (
                    <TouchableOpacity
                      key={su.id}
                      style={s.setupChip}
                      onPress={() => handleQuickCast(su)}
                      activeOpacity={0.8}
                    >
                      <Text style={s.setupChipText}>🎣 {su.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            <Text style={s.sectionTitle}>ACTIVE CASTS</Text>
            {activeCasts.length === 0 && (
              <Text style={s.emptyText}>
                No casts in the water yet. Tap "Cast" above to start tracking time immediately.
              </Text>
            )}

            {activeCasts.map((cast) => (
              <CastCard
                key={cast.id}
                cast={cast}
                settings={settings}
                expanded={expandedId === cast.id}
                onToggle={() => toggleExpand(cast.id)}
                onCatch={() => handleCatch(cast.id)}
                onStop={() => {
                  stopCast(cast.id);
                  if (expandedId === cast.id) setExpandedId(null);
                  if (editCastId === cast.id) resetDrawer();
                }}
                onDiscard={() => {
                  cancelCast(cast.id);
                  if (expandedId === cast.id) setExpandedId(null);
                  if (editCastId === cast.id) resetDrawer();
                }}
                onSetAlarm={(minutes) => setCastAlarm(cast.id, minutes)}
                onEdit={() => openEditDrawer(cast.id)}
              />
            ))}

            <Text style={s.sectionTitle}>RECENT ACTIVITY</Text>
            {recentLogs.length === 0 && <Text style={s.emptyText}>No activity yet.</Text>}
            {recentLogs.map((log) => {
              const handleLogRecast = () => {
                startCast({
                  label: getNextCastLabel(),
                  setupId: log.setupId || null,
                  rodId: log.rodId || null,
                  reelId: log.reelId || null,
                  presentations: log.presentations || [],
                  hooks: log.hooks || [],
                  feedBait: log.feedBait || null,
                });
              };
              const waterTime = log.castTime ? formatDuration(log.castTime, log.timestamp) : null;
              const feedSummary = formatFeedBaitSummary(log.feedBait);
              const floatieNames = (log.hooks || [])
                .flatMap((h) => h.floaties || [])
                .map((f) => f.typeName)
                .filter(Boolean);
              const gearLabel = log.setupName || (log.rodId ? log.rodName : null);
              const primaryTitle =
                log.type === 'catch'
                  ? `${log.species || 'Catch'} (${log.castLabel || log.rodName || 'Cast'})`
                  : log.castLabel || log.rodName || 'Cast';

              return (
                <View key={log.id} style={s.logCard}>
                  <View style={s.logRow}>
                    <Text style={[s.logCheck, log.type !== 'catch' && s.logNoActionIcon]}>
                      {log.type === 'catch' ? '✓' : '•'}
                    </Text>
                    <View style={s.logInfo}>
                      <Text style={s.logTitle}>
                        {primaryTitle}
                        {gearLabel ? <Text style={s.logTitleDetail}>  •  {gearLabel}</Text> : null}
                      </Text>
                      {(feedSummary || floatieNames.length > 0) && (
                        <Text style={s.logRigLine}>
                          {[feedSummary, floatieNames.join(' + ')].filter(Boolean).join('  •  ')}
                        </Text>
                      )}
                      <Text style={s.logMeta}>
                        {log.type === 'catch' && log.weight ? `Weight: ${log.weight} kg  •  ` : ''}
                        {log.type === 'catch' && log.length ? `Length: ${log.length} cm  •  ` : ''}
                        {new Date(log.castTime || log.timestamp).toLocaleString()}
                        {waterTime ? `  •  In water: ${waterTime}` : ''}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[s.headerActionBtn, s.headerEditBtn, s.logEditBtn]}
                      onPress={() => openEditLogDrawer(log)}
                      activeOpacity={0.8}
                    >
                      <Text style={s.headerActionText}>✎</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[s.headerActionBtn, s.headerStopBtn, s.logRebaitBtn]}
                      onPress={handleLogRecast}
                      activeOpacity={0.8}
                    >
                      <Text style={s.headerActionText}>↻</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[s.headerActionBtn, s.headerStopBtn, s.logDeleteBtn]}
                      onPress={() => {
                        removeLog(log.id);
                        if (editLogId === log.id) resetDrawer();
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={s.headerActionText}>×</Text>
                    </TouchableOpacity>
                    <View style={[s.badgeMini, log.type === 'catch' ? s.badgeCatch : s.badgeNoAction]}>
                      <Text style={s.badgeMiniText}>
                        {log.type === 'catch' ? 'Catch' : 'No Action'}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>

          {visibleBlocks.length > 0 && (
            <View style={[s.blocksRail, !isMobileApp && s.blocksRailWide]}>
              {visibleBlocks.map((block) => {
                const BlockComponent = block.component;
                return <BlockComponent key={block.id} />;
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <Modal
        visible={Boolean(catchCastId)}
        transparent
        animationType="fade"
        onRequestClose={() => setCatchCastId(null)}
      >
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>Log Catch</Text>
            <Text style={s.modalLabel}>Species</Text>
            <TextInput
              style={s.modalInput}
              placeholder="e.g. Carp, Bass"
              placeholderTextColor="#607d8b"
              value={catchSpecies}
              onChangeText={setCatchSpecies}
            />
            {speciesSuggestions.length > 0 && (
              <View style={s.speciesSuggestionsRow}>
                {speciesSuggestions.map((sp) => (
                  <TouchableOpacity
                    key={sp}
                    style={s.speciesChip}
                    onPress={() => setCatchSpecies(sp)}
                    activeOpacity={0.8}
                  >
                    <Text style={s.speciesChipText}>{sp}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            <View style={s.modalMetricsRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.modalLabel}>Weight (kg)</Text>
                <TextInput
                  style={s.modalInput}
                  placeholder="e.g. 3.2"
                  placeholderTextColor="#607d8b"
                  keyboardType="numeric"
                  value={catchWeight}
                  onChangeText={setCatchWeight}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.modalLabel}>Length (cm)</Text>
                <TextInput
                  style={s.modalInput}
                  placeholder="e.g. 48"
                  placeholderTextColor="#607d8b"
                  keyboardType="numeric"
                  value={catchLength}
                  onChangeText={setCatchLength}
                />
              </View>
            </View>
            <View style={s.modalActions}>
              <TouchableOpacity
                style={[s.modalBtn, s.modalCancel]}
                onPress={() => setCatchCastId(null)}
                activeOpacity={0.8}
              >
                <Text style={s.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.modalBtn, s.modalConfirm]}
                onPress={confirmCatch}
                activeOpacity={0.8}
              >
                <Text style={s.modalConfirmText}>Confirm Catch</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      <Modal
        visible={showDrawer}
        transparent
        animationType="none"
        onRequestClose={resetDrawer}
      >
        <View
          style={[s.detailsOverlay, isMobileApp && s.detailsOverlayMobile]}
          onStartShouldSetResponder={() => true}
          onResponderRelease={resetDrawer}
        >
          <View
            style={[s.detailsSheet, isMobileApp && s.detailsSheetMobile]}
            onStartShouldSetResponder={() => true}
            onResponderRelease={(e) => {
              if (e?.stopPropagation) e.stopPropagation();
            }}
          >
            <View style={s.formHeaderRow}>
              <Text style={s.formTitle}>
                {isStaging
                  ? 'Pre-Configure Cast'
                  : editLogId
                    ? 'Edit Completed Cast'
                    : 'Edit Cast & Rig Details'}
              </Text>
              <TouchableOpacity onPress={resetDrawer} activeOpacity={0.8}>
                <Text style={s.formCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: '72dvh' }} contentContainerStyle={{ paddingBottom: 8 }}>
              {editLogId && (
                <View style={s.outcomeSection}>
                  <Text style={s.formLabel}>Outcome</Text>
                  <View style={s.checkboxGroup}>
                    <TouchableOpacity
                      style={[s.checkbox, editLogOutcome.type === 'no-action' && s.checkboxActive]}
                      onPress={() => setEditLogOutcome((o) => ({ ...o, type: 'no-action' }))}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          s.checkboxText,
                          editLogOutcome.type === 'no-action' && s.checkboxTextActive,
                        ]}
                      >
                        No Action
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[s.checkbox, editLogOutcome.type === 'catch' && s.checkboxCatchActive]}
                      onPress={() => setEditLogOutcome((o) => ({ ...o, type: 'catch' }))}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          s.checkboxText,
                          editLogOutcome.type === 'catch' && s.checkboxTextActive,
                        ]}
                      >
                        Catch
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {editLogOutcome.type === 'catch' && (
                    <View style={s.pickerRow}>
                      <TextInput
                        style={[s.formInput, { flex: 2, marginBottom: 0 }]}
                        placeholder="Species (e.g. Karp, Bass)"
                        placeholderTextColor={theme.textMutedOnDark}
                        value={editLogOutcome.species}
                        onChangeText={(t) => setEditLogOutcome((o) => ({ ...o, species: t }))}
                      />
                      <TextInput
                        style={[s.formInput, { flex: 1, marginLeft: 8, marginBottom: 0 }]}
                        placeholder="Weight (kg)"
                        placeholderTextColor={theme.textMutedOnDark}
                        keyboardType="numeric"
                        value={editLogOutcome.weight}
                        onChangeText={(t) => setEditLogOutcome((o) => ({ ...o, weight: t }))}
                      />
                      <TextInput
                        style={[s.formInput, { flex: 1, marginLeft: 8, marginBottom: 0 }]}
                        placeholder="Length (cm)"
                        placeholderTextColor={theme.textMutedOnDark}
                        keyboardType="numeric"
                        value={editLogOutcome.length}
                        onChangeText={(t) => setEditLogOutcome((o) => ({ ...o, length: t }))}
                      />
                    </View>
                  )}
                </View>
              )}

              <Text style={s.formLabel}>Cast Label</Text>
              <TextInput
                style={s.formInput}
                placeholder={`Cast label (optional, default: ${getNextCastLabel()})`}
                placeholderTextColor={theme.textMutedOnDark}
                value={form.label}
                onChangeText={(t) => setForm((f) => ({ ...f, label: t }))}
              />

              {!isStaging && (editLogId || casts.find((c) => c.id === editCastId)?.isActive) && (
                <View style={s.pickerRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.formLabel}>Start Time (HH:MM)</Text>
                    <TextInput
                      style={[s.formInput, { marginBottom: 0 }]}
                      placeholder="e.g. 14:30"
                      placeholderTextColor={theme.textMutedOnDark}
                      value={timeInputs.start}
                      onChangeText={(t) => setTimeInputs((ti) => ({ ...ti, start: t }))}
                    />
                  </View>
                  {editLogId && (
                    <View style={{ flex: 1, marginLeft: 8 }}>
                      <Text style={s.formLabel}>End / Catch Time (HH:MM)</Text>
                      <TextInput
                        style={[s.formInput, { marginBottom: 0 }]}
                        placeholder="e.g. 15:10"
                        placeholderTextColor={theme.textMutedOnDark}
                        value={timeInputs.end}
                        onChangeText={(t) => setTimeInputs((ti) => ({ ...ti, end: t }))}
                      />
                    </View>
                  )}
                </View>
              )}

              <Text style={s.formLabel}>Setup</Text>
              <View style={s.checkboxGroup}>
                <TouchableOpacity
                  style={[s.checkbox, !form.setupId && s.checkboxActive]}
                  onPress={() => setForm((f) => ({ ...f, setupId: '' }))}
                  activeOpacity={0.8}
                >
                  <Text style={[s.checkboxText, !form.setupId && s.checkboxTextActive]}>None</Text>
                </TouchableOpacity>
                {savedSetups.map((su) => {
                  const active = form.setupId === su.id;
                  return (
                    <TouchableOpacity
                      key={su.id}
                      style={[s.checkbox, active && s.checkboxActive]}
                      onPress={() =>
                        setForm((f) => ({
                          ...f,
                          setupId: su.id,
                          rodId: su.rodId || f.rodId,
                        }))
                      }
                      activeOpacity={0.8}
                    >
                      <Text style={[s.checkboxText, active && s.checkboxTextActive]}>
                        {su.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={s.formLabel}>Rod</Text>
              <View style={s.checkboxGroup}>
                <TouchableOpacity
                  style={[s.checkbox, !form.rodId && s.checkboxActive]}
                  onPress={() => setForm((f) => ({ ...f, rodId: '' }))}
                  activeOpacity={0.8}
                >
                  <Text style={[s.checkboxText, !form.rodId && s.checkboxTextActive]}>None</Text>
                </TouchableOpacity>
                {equipmentRods.map((r) => {
                  const active = form.rodId === r.id;
                  return (
                    <TouchableOpacity
                      key={r.id}
                      style={[s.checkbox, active && s.checkboxActive]}
                      onPress={() => setForm((f) => ({ ...f, rodId: r.id }))}
                      activeOpacity={0.8}
                    >
                      <Text style={[s.checkboxText, active && s.checkboxTextActive]}>
                        {r.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={s.formLabel}>Presentation Style</Text>
              <View style={s.checkboxGroup}>
                {(settings.presentationStyles || []).map((name) => {
                  const active = form.presentations.includes(name);
                  return (
                    <TouchableOpacity
                      key={name}
                      style={[s.checkbox, active && s.checkboxActive]}
                      onPress={() => togglePresentation(name)}
                      activeOpacity={0.8}
                    >
                      <Text style={[s.checkboxText, active && s.checkboxTextActive]}>{name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={s.formLabel}>Feed Bait</Text>
              <View style={s.checkboxGroup}>
                <TouchableOpacity
                  style={[s.checkbox, !feedBait.baitId && s.checkboxActive]}
                  onPress={() => setFeedBait((fb) => ({ ...fb, baitId: '' }))}
                  activeOpacity={0.8}
                >
                  <Text style={[s.checkboxText, !feedBait.baitId && s.checkboxTextActive]}>
                    None
                  </Text>
                </TouchableOpacity>
                {(settings.baits || []).map((b) => {
                  const active = feedBait.baitId === b.id;
                  return (
                    <TouchableOpacity
                      key={b.id}
                      style={[s.checkbox, active && s.checkboxActive]}
                      onPress={() => setFeedBait((fb) => ({ ...fb, baitId: b.id }))}
                      activeOpacity={0.8}
                    >
                      <Text style={[s.checkboxText, active && s.checkboxTextActive]}>
                        {b.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={s.formLabel}>Dips (tap one or more)</Text>
              <View style={s.checkboxGroup}>
                {(settings.dips || []).length === 0 && (
                  <Text style={s.noDetailsHint}>Add dips in Settings to quick-tag casts.</Text>
                )}
                {(settings.dips || []).map((dip) => {
                  const active = feedBait.dipIds.includes(dip.id);
                  return (
                    <TouchableOpacity
                      key={dip.id}
                      style={[s.checkbox, active && s.checkboxActive]}
                      onPress={() => toggleDip(dip.id)}
                      activeOpacity={0.8}
                    >
                      <Text style={[s.checkboxText, active && s.checkboxTextActive]}>
                        {active ? '☑ ' : '☐ '}
                        {dip.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={s.formLabel}>Hooks &amp; Floaties</Text>
              {hooks.map((hook, idx) => (
                <View key={idx} style={s.hookCard}>
                  <View style={s.hookCardHeader}>
                    <Text style={s.hookCardTitle}>Hook {idx + 1}</Text>
                    <View style={s.hookHeaderActions}>
                      <TouchableOpacity
                        style={[s.hairRigPill, hook.hairRigged && s.hairRigPillActive]}
                        onPress={() => updateHook(idx, 'hairRigged', !hook.hairRigged)}
                        activeOpacity={0.8}
                      >
                        <Text style={[s.hairRigText, hook.hairRigged && s.hairRigTextActive]}>
                          {hook.hairRigged ? '☑ Hair Rig' : '☐ Hair Rig'}
                        </Text>
                      </TouchableOpacity>
                      {hooks.length > 1 && (
                        <TouchableOpacity onPress={() => removeHook(idx)} activeOpacity={0.8}>
                          <Text style={s.removeHookText}>Remove</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>

                  <View style={s.pickerRow}>
                    <Text style={s.pickerLabel}>Count:</Text>
                    <TouchableOpacity
                      style={s.stepperBtn}
                      onPress={() =>
                        setFloatieCount(idx, String(Math.max(1, (hook.floaties?.length || 1) - 1)))
                      }
                      activeOpacity={0.8}
                    >
                      <Text style={s.stepperBtnText}>-</Text>
                    </TouchableOpacity>
                    <Text style={s.stepperCountText}>{hook.floaties?.length || 1}</Text>
                    <TouchableOpacity
                      style={s.stepperBtn}
                      onPress={() =>
                        setFloatieCount(idx, String(Math.min(3, (hook.floaties?.length || 1) + 1)))
                      }
                      activeOpacity={0.8}
                    >
                      <Text style={s.stepperBtnText}>+</Text>
                    </TouchableOpacity>
                  </View>

                  {(hook.floaties || []).map((f, fi) => (
                    <View key={fi} style={{ marginTop: 6 }}>
                      <Text style={s.floatieSlotLabel}>Floatie #{fi + 1}</Text>
                      <View style={s.checkboxGroup}>
                        <TouchableOpacity
                          style={[s.checkbox, !f.typeId && s.checkboxActive]}
                          onPress={() => updateFloatieType(idx, fi, '')}
                          activeOpacity={0.8}
                        >
                          <Text style={[s.checkboxText, !f.typeId && s.checkboxTextActive]}>
                            None
                          </Text>
                        </TouchableOpacity>
                        {(settings.floatieTypes || []).map((ft) => {
                          const active = f.typeId === ft.id;
                          return (
                            <TouchableOpacity
                              key={ft.id}
                              style={[s.checkbox, active && s.checkboxActive]}
                              onPress={() => updateFloatieType(idx, fi, ft.id)}
                              activeOpacity={0.8}
                            >
                              <Text style={[s.checkboxText, active && s.checkboxTextActive]}>
                                {ft.name}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  ))}
                </View>
              ))}
              <TouchableOpacity style={s.addHookBtn} onPress={addHook} activeOpacity={0.8}>
                <Text style={s.addHookBtnText}>+ Add Another Hook</Text>
              </TouchableOpacity>
            </ScrollView>

            {isStaging ? (
              <View style={s.drawerActionsRow}>
                <TouchableOpacity
                  style={[s.submitBtn, { flex: 1 }]}
                  onPress={() => handleSaveStaged(true)}
                  activeOpacity={0.8}
                >
                  <Text style={s.submitBtnText}>Cast Now</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.recastSaveBtn, { flex: 1 }]}
                  onPress={() => handleSaveStaged(false)}
                  activeOpacity={0.8}
                >
                  <Text style={s.recastSaveBtnText}>Save as Ready</Text>
                </TouchableOpacity>
              </View>
            ) : editLogId ? (
              <View style={s.drawerActionsRow}>
                <TouchableOpacity
                  style={[s.submitBtn, { flex: 1 }]}
                  onPress={() => handleSaveLogChanges(false)}
                  activeOpacity={0.8}
                >
                  <Text style={s.submitBtnText}>Save Changes</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.recastSaveBtn, { flex: 1 }]}
                  onPress={() => handleSaveLogChanges(true)}
                  activeOpacity={0.8}
                >
                  <Text style={s.recastSaveBtnText}>Save &amp; Cast Again</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={s.drawerActionsRow}>
                <TouchableOpacity
                  style={[s.submitBtn, { flex: 1 }]}
                  onPress={handleSaveDetailsOnly}
                  activeOpacity={0.8}
                >
                  <Text style={s.submitBtnText}>Save Details</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.recastSaveBtn, { flex: 1 }]}
                  onPress={handleSaveAndRecast}
                  activeOpacity={0.8}
                >
                  <Text style={s.recastSaveBtnText}>Save &amp; Re-cast</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </>

  );
}

const s = StyleSheet.create({
  pageContainer: { padding: 20 },
  layoutGrid: { flexDirection: 'column', gap: 20 },
  layoutGridWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  mainColumn: { flex: 1, maxWidth: 800, minWidth: 0 },
  blocksRail: { width: '100%' },
  blocksRailWide: { width: 360, flexShrink: 0 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  pageTitle: { fontSize: 28, fontWeight: 'bold', color: '#e0e0e0' },
  profileIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1e3a5f',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileIconText: { fontSize: 18 },

  quickCastBar: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  quickCastPrimaryBtn: {
    flex: 2,
    backgroundColor: '#d47a42',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickCastPrimaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  stageCastBtn: {
    flex: 1,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageCastBtnText: { color: theme.accent, fontWeight: '700', fontSize: 14 },
  stagedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.accent,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  stagedChipCastText: { color: theme.textOnDark, fontSize: 13, fontWeight: '700' },
  stagedChipEditText: { color: '#fbc02d', fontSize: 13, fontWeight: '700' },
  stagedChipDelText: { color: '#ef5350', fontSize: 15, fontWeight: '700' },

  setupChipsSection: { marginBottom: 16 },
  setupChipsLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#607d8b',
    letterSpacing: 1,
    marginBottom: 8,
  },
  setupChipsRow: { flexDirection: 'row', gap: 8 },
  setupChip: {
    backgroundColor: '#132f4c',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.35)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  setupChipText: { color: '#e0e0e0', fontSize: 13, fontWeight: '600' },

  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.accent,
    letterSpacing: 1,
    marginBottom: 14,
    marginTop: 8,
  },
  emptyText: { color: theme.textMutedOnDark, fontStyle: 'italic', marginBottom: 14 },

  castCard: {
    backgroundColor: '#132f4c',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.25)',
    marginBottom: 12,
    overflow: 'hidden',
  },
  castCardExpanded: { borderColor: 'rgba(0,188,212,0.5)' },
  castHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14 },
  castHeaderCollapsed: { flexWrap: 'wrap', gap: 8 },
  castHeaderLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 0 },
  castIcon: { fontSize: 18, marginRight: 8 },
  castTitle: { fontSize: 16, fontWeight: '700', color: '#e0e0e0' },
  castSubtitle: { fontSize: 12, color: '#90a4ae', marginTop: 2 },
  castHeaderCenter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  castHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerActionBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  headerEditBtn: { backgroundColor: '#1e3a5f' },
  headerCatchBtn: { backgroundColor: '#e65100' },
  headerStopBtn: { backgroundColor: '#455a64' },
  headerActionText: { color: '#fff', fontSize: 14 },
  timerInline: { fontSize: 18, color: '#00acc1', fontWeight: '300', marginLeft: 4 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },

  castBody: { paddingHorizontal: 14, paddingBottom: 14 },
  castRow: { flexDirection: 'row', marginBottom: 12 },
  castInfo: { flex: 1, justifyContent: 'center' },
  castInfoLabel: { fontSize: 13, color: '#90a4ae', marginBottom: 4 },
  castInfoValue: { color: '#e0e0e0', fontWeight: '600' },
  noDetailsHint: { fontSize: 12, color: '#607d8b', fontStyle: 'italic' },

  hooksSection: {
    marginBottom: 12,
    padding: 10,
    backgroundColor: 'rgba(0,0,0,0.15)',
    borderRadius: 8,
  },
  hooksTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#00acc1',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  hookRow: { flexDirection: 'row', marginBottom: 4 },
  hookLabel: { fontSize: 12, color: '#607d8b', width: 60, fontWeight: '600' },
  hookValue: { fontSize: 12, color: '#e0e0e0', flex: 1 },

  timerBlock: {
    alignItems: 'center',
    marginVertical: 14,
    marginHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderRadius: 8,
  },
  timerLabel: {
    fontSize: 12,
    color: '#607d8b',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  timerValue: { fontSize: 36, fontWeight: '300', color: '#e0e0e0' },
  timerOverdue: { color: '#ff5252' },
  timerBlockOverdue: { backgroundColor: 'rgba(183,28,28,0.25)' },
  timerValueOverdue: { color: '#ff5252' },

  actionRow: { flexDirection: 'row', marginBottom: 10 },
  actionBtn: { flex: 1, paddingVertical: 14, borderRadius: 8, alignItems: 'center', marginRight: 8 },
  catchBtn: { backgroundColor: '#e65100', marginRight: 8 },
  stopBtn: { backgroundColor: '#455a64', marginRight: 0 },
  catchBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  stopBtnText: { color: '#e0e0e0', fontWeight: '700', fontSize: 14 },

  alarmSection: { marginBottom: 14, paddingHorizontal: 14 },
  alarmLabel: {
    fontSize: 12,
    color: '#00acc1',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 6,
  },
  alarmRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  alarmInput: {
    backgroundColor: '#0d2137',
    color: '#e0e0e0',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    fontSize: 14,
    minWidth: 60,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.25)',
  },
  alarmBtn: {
    backgroundColor: '#1e3a5f',
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.25)',
  },
  alarmBtnClear: { backgroundColor: 'transparent', borderColor: 'rgba(239,83,80,0.4)' },
  alarmBtnText: { color: '#00acc1', fontSize: 12, fontWeight: '600' },
  alarmInfo: {
    fontSize: 12,
    color: '#607d8b',
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  castFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,188,212,0.15)',
  },
  footerText: { color: '#607d8b', fontSize: 12 },
  footerDanger: { color: '#ef5350' },
  footerEdit: { color: '#fbc02d', fontWeight: '600' },

  formCard: {
    backgroundColor: '#132f4c',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.35)',
    padding: 16,
    marginBottom: 18,
  },
  formHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  formTitle: { fontSize: 16, fontWeight: '700', color: '#e0e0e0' },
  formCloseText: { color: '#90a4ae', fontSize: 18, paddingHorizontal: 4 },
  formInput: {
    backgroundColor: '#0d2137',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.2)',
    borderRadius: 8,
    padding: 12,
    color: '#e0e0e0',
    fontSize: 14,
    marginBottom: 10,
  },
  formLabel: { fontSize: 13, fontWeight: '600', color: '#90a4ae', marginBottom: 8, marginTop: 6 },
  pickerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  pickerLabel: { fontSize: 13, color: '#90a4ae', width: 74 },

  moreDetailsToggle: {
    padding: 10,
    borderRadius: 6,
    backgroundColor: '#0d2137',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.2)',
    alignItems: 'center',
    marginBottom: 12,
    marginTop: 2,
  },
  moreDetailsToggleText: { color: '#00acc1', fontSize: 13, fontWeight: '600' },
  moreDetailsBlock: { marginBottom: 8 },

  checkboxGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  checkbox: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: '#0d2137',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.2)',
  },
  checkboxActive: { backgroundColor: '#00acc1', borderColor: '#00acc1' },
  checkboxCatchActive: { backgroundColor: '#2e7d32', borderColor: '#2e7d32' },
  outcomeSection: { marginBottom: 10 },
  checkboxText: { color: '#90a4ae', fontSize: 13 },
  checkboxTextActive: { color: '#fff', fontWeight: '600' },

  hookCard: {
    backgroundColor: '#0d2137',
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.15)',
  },
  hookCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  hookCardTitle: { fontSize: 13, fontWeight: '700', color: '#00acc1' },
  hookHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hairRigPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.25)',
  },
  hairRigPillActive: { backgroundColor: '#00acc1', borderColor: '#00acc1' },
  hairRigText: { color: '#90a4ae', fontSize: 11, fontWeight: '600' },
  hairRigTextActive: { color: '#fff' },
  removeHookText: { color: '#ef5350', fontSize: 12 },
  addHookBtn: {
    padding: 10,
    borderRadius: 6,
    backgroundColor: '#1e3a5f',
    alignItems: 'center',
    marginBottom: 10,
  },
  addHookBtnText: { color: '#00acc1', fontSize: 13, fontWeight: '600' },

  drawerActionsRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  submitBtn: {
    backgroundColor: '#00acc1',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 4,
  },
  submitBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  recastSaveBtn: {
    backgroundColor: '#1e3a5f',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.4)',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 4,
  },
  recastSaveBtnText: { color: '#00acc1', fontWeight: '700', fontSize: 15 },

  quickAddToggle: {
    padding: 10,
    borderRadius: 6,
    backgroundColor: '#1e3a5f',
    alignItems: 'center',
    marginBottom: 10,
  },
  quickAddToggleText: { color: '#00acc1', fontSize: 13, fontWeight: '600' },
  quickAddCard: {
    backgroundColor: '#0d2137',
    borderRadius: 8,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.15)',
  },
  quickAddTitle: { fontSize: 13, fontWeight: '700', color: '#00acc1', marginBottom: 10 },

  selectField: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0d2137',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.2)',
    borderRadius: 8,
    padding: 10,
    height: 40,
  },
  selectText: { color: '#e0e0e0', fontSize: 14, flex: 1 },
  selectArrow: { color: '#90a4ae', fontSize: 12 },
  selectDropdown: {
    backgroundColor: '#0d2137',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.3)',
    borderRadius: 8,
    marginTop: 4,
    overflow: 'hidden',
    zIndex: 50,
  },
  selectOption: { padding: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(0,188,212,0.1)' },
  selectOptionActive: { backgroundColor: 'rgba(0,172,193,0.15)' },
  selectOptionText: { color: '#e0e0e0', fontSize: 14 },
  selectOptionTextActive: { color: '#00acc1', fontWeight: '600' },

  stepperBtn: {
    backgroundColor: '#1e3a5f',
    borderRadius: 6,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.25)',
  },
  stepperBtnText: { color: '#00acc1', fontSize: 18, fontWeight: '700', lineHeight: 22 },
  floatieCell: { flex: 1, minWidth: 0, marginLeft: 6 },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#132f4c',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.3)',
    padding: 24,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#e0e0e0', marginBottom: 16 },
  modalLabel: { fontSize: 13, color: '#90a4ae', marginBottom: 6 },
  modalInput: {
    backgroundColor: '#0d2137',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.2)',
    borderRadius: 8,
    padding: 12,
    color: '#e0e0e0',
    fontSize: 16,
    marginBottom: 14,
  },
  speciesSuggestionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: -6,
    marginBottom: 14,
  },
  speciesChip: {
    backgroundColor: '#1e3a5f',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.3)',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  speciesChipText: { color: '#00acc1', fontSize: 12, fontWeight: '600' },
  modalMetricsRow: { flexDirection: 'row', gap: 10 },
  modalActions: { flexDirection: 'row' },
  modalBtn: { flex: 1, padding: 12, borderRadius: 8, alignItems: 'center', marginRight: 8 },
  modalCancel: { backgroundColor: '#455a64', marginRight: 8 },
  modalConfirm: { backgroundColor: '#e65100', marginRight: 0 },
  modalCancelText: { color: '#e0e0e0', fontWeight: '600' },
  modalConfirmText: { color: '#fff', fontWeight: '700' },

  detailsOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  detailsOverlayMobile: {
    justifyContent: 'flex-end',
    padding: 0,
  },
  detailsSheet: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: theme.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 18,
  },
  detailsSheetMobile: {
    maxWidth: '100%',
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    paddingBottom: 24,
  },
  stepperCountText: {
    color: theme.textOnDark,
    fontSize: 15,
    fontWeight: '700',
    minWidth: 28,
    textAlign: 'center',
  },
  floatieSlotLabel: {
    fontSize: 11,
    color: theme.textMutedOnDark,
    fontWeight: '600',
    marginBottom: 4,
  },
  aiPromptBody: { color: '#cfd8dc', fontSize: 14, lineHeight: 20, marginBottom: 16 },
  aiPromptActions: { gap: 10 },
  aiPromptPrimary: { backgroundColor: '#00acc1', marginRight: 0 },
  silenceBtn: { paddingVertical: 8, alignItems: 'center' },
  silenceBtnText: { color: '#90a4ae', fontSize: 13, fontWeight: '600' },

  logCard: {
    backgroundColor: '#132f4c',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.15)',
    padding: 14,
    marginBottom: 10,
  },
  logRow: { flexDirection: 'row', alignItems: 'center' },
  logCheck: { fontSize: 16, color: '#43a047', marginRight: 10, fontWeight: '700' },
  logNoActionIcon: { color: '#90a4ae' },
  logInfo: { flex: 1 },
  logTitle: { fontSize: 15, fontWeight: '600', color: '#e0e0e0' },
  logTitleDetail: { fontSize: 13, fontWeight: '400', color: '#90a4ae' },
  logRigLine: { fontSize: 12, color: '#00acc1', marginTop: 3 },
  logMeta: { fontSize: 12, color: '#607d8b', marginTop: 3 },
  badgeMini: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  badgeCatch: { backgroundColor: '#2e7d32' },
  badgeNoAction: { backgroundColor: '#455a64' },
  badgeMiniText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  logEditBtn: { marginRight: 6, paddingHorizontal: 10, paddingVertical: 6 },
  logRebaitBtn: { marginRight: 6, paddingHorizontal: 10, paddingVertical: 6 },
  logDeleteBtn: { marginRight: 6, paddingHorizontal: 10, paddingVertical: 6 },
});
