import { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { useAppStore } from '../../store/useAppStore';

function useTimer(t, alarmMinutes) {
  const [e, setE] = useState({ time: '--:--:--', isOverdue: false });
  useEffect(() => {
    if (!t) { setE({ time: '--:--:--', isOverdue: false }); return; }
    const u = () => {
      const d = Date.now() - new Date(t).getTime();
      const h = Math.floor(d / 3600000);
      const m = Math.floor((d % 3600000) / 60000);
      const s = Math.floor((d % 60000) / 1000);
      const time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      const isOverdue = alarmMinutes && d >= alarmMinutes * 60000;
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
  } catch (_) { /* ignore */ }
}

function Badge({ label, color }) {
  return <View style={[s.badge, { backgroundColor: color }]}><Text style={s.badgeText}>{label}</Text></View>;
}

function RodCard({ rod, settings, expanded, onToggle, onCatch, onStop, onRemove, onToggleActive, onSetAlarm, onEdit }) {
  const alarmMins = rod.alarmMinutes || null;
  const timer = useTimer(rod.isActive ? rod.castTime : null, alarmMins);
  const eq = rod.equipment || {};
  const presentations = rod.presentations || [];
  const hooks = rod.hooks || [];
  const setup = rod.setupId ? (settings.equipment.setups || []).find((s) => s.id === rod.setupId) : null;
  const rodEquip = setup ? (settings.equipment.rods || []).find((r) => r.id === setup.rodId) : (settings.equipment.rods || []).find((r) => r.id === eq.rod);
  const reelEquip = setup ? (settings.equipment.reels || []).find((r) => r.id === setup.reelId) : (settings.equipment.reels || []).find((r) => r.id === eq.reel);
  const [alarmInput, setAlarmInput] = useState(alarmMins ? String(alarmMins) : '');

  useEffect(() => {
    if (timer.isOverdue && rod.isActive) {
      playAlarmSound();
    }
  }, [timer.isOverdue, rod.isActive]);

  return (
    <View style={[s.rodCard, expanded && s.rodCardExpanded]}>
      <TouchableOpacity onPress={onToggle} activeOpacity={1} style={[s.rodHeader, !expanded && s.rodHeaderCollapsed]}>
        <View style={s.rodHeaderLeft}>
          <Text style={s.rodIcon}>🎣</Text>
          <Text style={s.rodTitle}>{rod.name}</Text>
        </View>
        <View style={s.rodHeaderCenter}>
          {rod.isActive && (
            timer.isOverdue
              ? <Badge label="REEL IN" color="#b71c1c" />
              : <Badge label="ACTIVE" color="#2e7d32" />
          )}
          {rod.isActive && !expanded && (
            <Text style={[s.timerInline, timer.isOverdue && s.timerOverdue]}>{timer.time}</Text>
          )}
        </View>
        <View style={s.rodHeaderRight}>
          {!expanded && (
            <>
              <TouchableOpacity style={[s.headerActionBtn, s.headerCatchBtn]} onPress={onCatch} activeOpacity={0.8}>
                <Text style={s.headerActionText}>🎣</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.headerActionBtn, s.headerStopBtn]} onPress={onStop} activeOpacity={0.8}>
                <Text style={s.headerActionText}>{rod.isActive ? '⏹' : '↻'}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </TouchableOpacity>
      {expanded && (
        <>
          {rod.isActive && (
            <View style={[s.timerBlock, timer.isOverdue && s.timerBlockOverdue]}>
              <Text style={s.timerLabel}>Time since cast</Text>
              <Text style={[s.timerValue, timer.isOverdue && s.timerValueOverdue]}>{timer.time}</Text>
            </View>
          )}
          {rod.isActive && (
            <View style={s.alarmSection}>
              <Text style={s.alarmLabel}>Recast Alarm</Text>
              <View style={s.alarmRow}>
                <TextInput
                  style={s.alarmInput}
                  keyboardType="numeric"
                  placeholder="Min"
                  placeholderTextColor="#607d8b"
                  value={alarmInput}
                  onChangeText={setAlarmInput}
                />
                <TouchableOpacity
                  style={s.alarmBtn}
                  onPress={() => { const m = parseInt(alarmInput, 10); onSetAlarm(!isNaN(m) && m > 0 ? m : null); }}
                  activeOpacity={0.8}
                >
                  <Text style={s.alarmBtnText}>{alarmMins ? 'Update Alarm' : 'Set Alarm'}</Text>
                </TouchableOpacity>
                {alarmMins && (
                  <TouchableOpacity
                    style={[s.alarmBtn, s.alarmBtnClear]}
                    onPress={() => { setAlarmInput(''); onSetAlarm(null); }}
                    activeOpacity={0.8}
                  >
                    <Text style={s.alarmBtnText}>Clear</Text>
                  </TouchableOpacity>
                )}
              </View>
              {alarmMins && <Text style={s.alarmInfo}>Alarm set for {alarmMins} minute{alarmMins > 1 ? 's' : ''}</Text>}
            </View>
          )}
          <View style={s.rodBody}>
            <View style={s.rodRow}>
              <View style={s.rodImagePlaceholder}><Text style={s.rodImageIcon}>📷</Text></View>
              <View style={s.rodInfo}>
                {setup && <Text style={s.rodInfoLabel}>Setup: <Text style={s.rodInfoValue}>{setup.name}</Text></Text>}
                {rodEquip && <Text style={s.rodInfoLabel}>Rod: <Text style={s.rodInfoValue}>{rodEquip.name}</Text></Text>}
                {reelEquip && <Text style={s.rodInfoLabel}>Reel: <Text style={s.rodInfoValue}>{reelEquip.name}</Text></Text>}
                {setup?.lineThickness && <Text style={s.rodInfoLabel}>Line: <Text style={s.rodInfoValue}>{setup.lineThickness}{setup.lineType ? ` ${setup.lineType}` : ''}</Text></Text>}
                {presentations.length > 0 && <Text style={s.rodInfoLabel}>Style: <Text style={s.rodInfoValue}>{presentations.join(', ')}</Text></Text>}
                {rod.baitType && !rodEquip && <Text style={s.rodInfoLabel}>Bait: <Text style={s.rodInfoValue}>{rod.baitType}</Text></Text>}
                {rod.presentationStyle && !rodEquip && <Text style={s.rodInfoLabel}>Presentation: <Text style={s.rodInfoValue}>{rod.presentationStyle}</Text></Text>}
              </View>
            </View>
            {hooks.length > 0 && (
              <View style={s.hooksSection}>
                <Text style={s.hooksTitle}>Hooks</Text>
                {hooks.map((h, i) => (
                  <View key={i} style={s.hookRow}>
                    <Text style={s.hookLabel}>Hook {i + 1}</Text>
                    <Text style={s.hookValue}>
                      {h.floaties?.length > 0 ? h.floaties.map((f) => f.typeName || 'Unknown').join(' + ') : 'No floaties'}
                      {h.hairRigged && ' • Hair rigged'}
                    </Text>
                  </View>
                ))}
                {rod.feedBait && (
                  <View style={s.hookRow}>
                    <Text style={s.hookLabel}>Feed</Text>
                    <Text style={s.hookValue}>
                      {rod.feedBait.baitName || 'None'}
                      {rod.feedBait.dipName && ` • Dip: ${rod.feedBait.dipName}`}
                    </Text>
                  </View>
                )}
              </View>
            )}
            <View style={s.actionRow}>
              <TouchableOpacity style={[s.actionBtn, s.catchBtn]} onPress={onCatch} activeOpacity={0.8}>
                <Text style={s.catchBtnText}>I CAUGHT A FISH!</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.actionBtn, s.stopBtn]} onPress={onStop} activeOpacity={0.8}>
                <Text style={s.stopBtnText}>{rod.isActive ? 'NO ACTION / STOP' : 'RE-CAST'}</Text>
              </TouchableOpacity>
            </View>
            <View style={s.rodFooter}>
              <TouchableOpacity onPress={onToggleActive} activeOpacity={0.8}>
                <Text style={s.footerText}>{rod.isActive ? 'Deactivate' : 'Activate'}</Text>
              </TouchableOpacity>
              {expanded && (
                <TouchableOpacity onPress={onEdit} activeOpacity={0.8}>
                  <Text style={[s.footerText, s.footerEdit]}>Edit</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={onRemove} activeOpacity={0.8}>
                <Text style={[s.footerText, s.footerDanger]}>Delete Rod</Text>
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
        <Text style={s.selectText} numberOfLines={1}>{selected ? selected.label : (placeholder || 'Select...')}</Text>
        <Text style={s.selectArrow}>{open ? '▲' : '▼'}</Text>
      </TouchableOpacity>
      {open && (
        <View style={s.selectDropdown}>
          {options.map((o) => (
            <TouchableOpacity key={o.value} style={[s.selectOption, value === o.value && s.selectOptionActive]} onPress={() => { onChange(o.value); setOpen(false); }} activeOpacity={0.8}>
              <Text style={[s.selectOptionText, value === o.value && s.selectOptionTextActive]}>{o.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

export default function DashboardScreen() {
  const rods = useAppStore((st) => st.rods);
  const logs = useAppStore((st) => st.logs);
  const settings = useAppStore((st) => st.settings);
  const addRod = useAppStore((st) => st.addRod);
  const catchFish = useAppStore((st) => st.catchFish);
  const reBait = useAppStore((st) => st.reBait);
  const removeRod = useAppStore((st) => st.removeRod);
  const toggleRodActive = useAppStore((st) => st.toggleRodActive);
  const setRodAlarm = useAppStore((st) => st.setRodAlarm);
  const addSetup = useAppStore((st) => st.addSetup);
  const removeLog = useAppStore((st) => st.removeLog);
  const updateRod = useAppStore((st) => st.updateRod);

  const [expandedId, setExpandedId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editRodId, setEditRodId] = useState(null);
  const [catchRodId, setCatchRodId] = useState(null);
  const [catchWeight, setCatchWeight] = useState('');
  const [catchSpecies, setCatchSpecies] = useState('');

  const [form, setForm] = useState({ setupId: '', presentations: [] });
  const [hooks, setHooks] = useState([{ floaties: [{ typeId: '' }], hairRigged: false }]);
  const [feedBait, setFeedBait] = useState({ baitId: '', dipId: '' });
  const [showQuickSetup, setShowQuickSetup] = useState(false);
  const [quickSetup, setQuickSetup] = useState({ name: '', rodId: '', reelId: '', lineThickness: '', lineType: '' });

  const toggleExpand = useCallback((id) => setExpandedId((p) => (p === id ? null : id)), []);

  const formatDuration = (start, end) => {
    const d = new Date(end).getTime() - new Date(start).getTime();
    const h = Math.floor(d / 3600000);
    const m = Math.floor((d % 3600000) / 60000);
    const s = Math.floor((d % 60000) / 1000);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const togglePresentation = (name) => {
    setForm((f) => ({ ...f, presentations: f.presentations.includes(name) ? f.presentations.filter((n) => n !== name) : [...f.presentations, name] }));
  };

  const updateHook = (idx, key, val) => {
    setHooks((h) => h.map((hook, i) => (i === idx ? { ...hook, [key]: val } : hook)));
  };

  const addHook = () => setHooks((h) => [...h, { floaties: [{ typeId: '' }], hairRigged: false }]);
  const removeHook = (idx) => setHooks((h) => h.filter((_, i) => i !== idx));

  const setFloatieCount = (idx, count) => {
    const n = Math.max(1, Math.min(3, parseInt(count) || 1));
    setHooks((h) => h.map((hook, i) => {
      if (i !== idx) return hook;
      const current = hook.floaties || [{ typeId: '' }];
      const firstType = current[0]?.typeId || '';
      let next = current.slice(0, n);
      while (next.length < n) next.push({ typeId: firstType });
      return { ...hook, floaties: next };
    }));
  };

  const updateFloatieType = (hookIdx, floatieIdx, typeId) => {
    setHooks((h) => h.map((hook, i) => {
      if (i !== hookIdx) return hook;
      const next = hook.floaties.map((f, fi) => (fi === floatieIdx ? { ...f, typeId } : f));
      return { ...hook, floaties: next };
    }));
  };

  const handleQuickAddSetup = () => {
    if (!quickSetup.name.trim() || !quickSetup.rodId || !quickSetup.reelId) return;
    addSetup({
      name: quickSetup.name.trim(),
      rodId: quickSetup.rodId,
      reelId: quickSetup.reelId,
      lineThickness: quickSetup.lineThickness.trim() || undefined,
      lineType: quickSetup.lineType.trim() || undefined,
    });
    setQuickSetup({ name: '', rodId: '', reelId: '', lineThickness: '', lineType: '' });
    setShowQuickSetup(false);
  };

  const handleCatch = (rodId) => { setCatchRodId(rodId); setCatchWeight(''); setCatchSpecies(''); };
  const confirmCatch = () => {
    if (!catchRodId) return;
    catchFish(catchRodId, catchSpecies.trim() || null, catchWeight ? parseFloat(catchWeight) : null);
    setCatchRodId(null); setCatchWeight(''); setCatchSpecies('');
  };

  const recentLogs = logs.slice().reverse().slice(0, 10);

  const openEditForm = (rodId) => {
    const rod = rods.find((r) => r.id === rodId);
    if (!rod) return;
    setForm({ setupId: rod.setupId || '', presentations: rod.presentations || [] });
    setHooks(
      (rod.hooks || []).length > 0
        ? rod.hooks.map((h) => ({
            floaties: (h.floaties || []).map((f) => ({ typeId: f.typeId || '' })),
            hairRigged: h.hairRigged || false,
          }))
        : [{ floaties: [{ typeId: '' }], hairRigged: false }]
    );
    setFeedBait(
      rod.feedBait
        ? { baitId: rod.feedBait.baitId || '', dipId: rod.feedBait.dipId || '' }
        : { baitId: '', dipId: '' }
    );
    setEditRodId(rodId);
    setShowForm(true);
    setShowQuickSetup(false);
  };

  const resetForm = () => {
    setForm({ setupId: '', presentations: [] });
    setHooks([{ floaties: [{ typeId: '' }], hairRigged: false }]);
    setFeedBait({ baitId: '', dipId: '' });
    setQuickSetup({ name: '', rodId: '', reelId: '', lineThickness: '', lineType: '' });
    setEditRodId(null);
    setShowForm(false);
    setShowQuickSetup(false);
  };

  const buildPayload = () => {
    const hookPayload = hooks.map((h) => ({
      ...h,
      floaties: h.floaties.map((f) => ({
        ...f,
        typeName: (settings.baitTypes || []).find((t) => t.id === f.typeId)?.name || 'Unknown',
      })),
    }));
    return {
      presentations: form.presentations,
      hooks: hookPayload,
      feedBait: feedBait.baitId
        ? {
            baitId: feedBait.baitId,
            baitName: (settings.baitTypes || []).find((t) => t.id === feedBait.baitId)?.name || 'Unknown',
            dipId: feedBait.dipId || null,
            dipName: feedBait.dipId ? (settings.baitTypes || []).find((t) => t.id === feedBait.dipId)?.name || 'Unknown' : null,
          }
        : null,
    };
  };

  const handleEditCast = () => {
    if (!editRodId) return;
    updateRod(editRodId, buildPayload());
    reBait(editRodId);
    resetForm();
  };

  const handleEditCatch = () => {
    if (!editRodId) return;
    updateRod(editRodId, buildPayload());
    setCatchRodId(editRodId);
    resetForm();
  };

  const handleAddRod = () => {
    const hookPayload = hooks.map((h) => ({
      ...h,
      floaties: h.floaties.map((f) => ({
        ...f,
        typeName: (settings.baitTypes || []).find((t) => t.id === f.typeId)?.name || 'Unknown',
      })),
    }));
    const rodPayload = {
      name: quickSetup.name || selectedSetupName || 'New Cast',
      setupId: form.setupId || null,
      presentations: form.presentations,
      hooks: hookPayload,
      feedBait: feedBait.baitId
        ? {
            baitId: feedBait.baitId,
            baitName: (settings.baitTypes || []).find((t) => t.id === feedBait.baitId)?.name || 'Unknown',
            dipId: feedBait.dipId || null,
            dipName: feedBait.dipId ? (settings.baitTypes || []).find((t) => t.id === feedBait.dipId)?.name || 'Unknown' : null,
          }
        : null,
      equipment: form.setupId
        ? { rod: quickSetup.rodId || null, reel: quickSetup.reelId || null, lineThickness: quickSetup.lineThickness || '', lineType: quickSetup.lineType || '' }
        : {},
    };
    addRod(rodPayload);
    resetForm();
  };

  return (
    <ScrollView contentContainerStyle={s.container}>
      <View style={s.headerRow}>
        <Text style={s.pageTitle}>Dashboard</Text>
        <View style={s.profileIcon}><Text style={s.profileIconText}>👤</Text></View>
      </View>

      <Text style={s.sectionTitle}>ACTIVE RODS</Text>
      {rods.length === 0 && <Text style={s.emptyText}>No rods set up yet. Add your first rod below.</Text>}

      {rods.map((rod) => (
        <RodCard
          key={rod.id}
          rod={rod}
          settings={settings}
          expanded={expandedId === rod.id}
          onToggle={() => toggleExpand(rod.id)}
          onCatch={() => handleCatch(rod.id)}
          onStop={() => { if (rod.isActive) reBait(rod.id); toggleRodActive(rod.id); }}
          onRemove={() => removeRod(rod.id)}
          onToggleActive={() => toggleRodActive(rod.id)}
          onSetAlarm={(minutes) => setRodAlarm(rod.id, minutes)}
          onEdit={() => openEditForm(rod.id)}
        />
      ))}

      {!editRodId && (
        <TouchableOpacity style={s.newRodBtn} onPress={() => setShowForm(!showForm)} activeOpacity={0.8}>
          <Text style={s.newRodBtnText}>{showForm ? 'Cancel' : '+ New Cast'}</Text>
        </TouchableOpacity>
      )}

      {showForm && (
        <View style={s.formCard}>
          <Text style={s.formTitle}>{editRodId ? 'Edit Cast' : 'New Cast'}</Text>

          <Text style={s.formLabel}>Equipment</Text>
          <View style={s.pickerRow}>
            <Text style={s.pickerLabel}>Setup:</Text>
            <SimpleSelect
              value={form.setupId}
              onChange={(v) => setForm((f) => ({ ...f, setupId: v }))}
              placeholder="Select setup..."
              options={[{ value: '', label: 'None' }, ...(settings.equipment.setups || []).map((su) => ({ value: su.id, label: su.name }))]}
            />
          </View>
          <TouchableOpacity style={s.quickAddToggle} onPress={() => setShowQuickSetup(!showQuickSetup)} activeOpacity={0.8}>
            <Text style={s.quickAddToggleText}>{showQuickSetup ? '▼ Hide Quick Add' : '▶ Quick Add Setup'}</Text>
          </TouchableOpacity>
          {showQuickSetup && (
            <View style={s.quickAddCard}>
              <Text style={s.quickAddTitle}>New Setup</Text>
              <TextInput style={s.formInput} placeholder="Setup name..." placeholderTextColor="#607d8b" value={quickSetup.name} onChangeText={(t) => setQuickSetup((qs) => ({ ...qs, name: t }))} />
              <View style={s.pickerRow}>
                <Text style={s.pickerLabel}>Rod:</Text>
                <SimpleSelect value={quickSetup.rodId} onChange={(v) => setQuickSetup((qs) => ({ ...qs, rodId: v }))} placeholder="Select rod..." options={[{ value: '', label: 'None' }, ...(settings.equipment.rods || []).map((r) => ({ value: r.id, label: r.name }))]} />
              </View>
              <View style={s.pickerRow}>
                <Text style={s.pickerLabel}>Reel:</Text>
                <SimpleSelect value={quickSetup.reelId} onChange={(v) => setQuickSetup((qs) => ({ ...qs, reelId: v }))} placeholder="Select reel..." options={[{ value: '', label: 'None' }, ...(settings.equipment.reels || []).map((r) => ({ value: r.id, label: r.name }))]} />
              </View>
              <View style={s.pickerRow}>
                <Text style={s.pickerLabel}>Line:</Text>
                <TextInput style={[s.formInput, { flex: 1 }]} placeholder="Thickness (e.g. 0.35mm)" placeholderTextColor="#607d8b" value={quickSetup.lineThickness} onChangeText={(t) => setQuickSetup((qs) => ({ ...qs, lineThickness: t }))} />
                <TextInput style={[s.formInput, { flex: 1, marginLeft: 8 }]} placeholder="Type (e.g. Mono)" placeholderTextColor="#607d8b" value={quickSetup.lineType} onChangeText={(t) => setQuickSetup((qs) => ({ ...qs, lineType: t }))} />
              </View>
              <TouchableOpacity style={s.submitBtn} onPress={handleQuickAddSetup} activeOpacity={0.8}>
                <Text style={s.submitBtnText}>Save Setup</Text>
              </TouchableOpacity>
            </View>
          )}

          <Text style={s.formLabel}>Presentation Styles</Text>
          <View style={s.checkboxGroup}>
            {(settings.presentationStyles || []).map((name) => (
              <TouchableOpacity key={name} style={[s.checkbox, form.presentations.includes(name) && s.checkboxActive]} onPress={() => togglePresentation(name)} activeOpacity={0.8}>
                <Text style={[s.checkboxText, form.presentations.includes(name) && s.checkboxTextActive]}>
                  {form.presentations.includes(name) ? '☑ ' : '☐ '}{name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={s.formLabel}>Feed Bait</Text>
          <View style={s.pickerRow}>
            <Text style={s.pickerLabel}>Bait:</Text>
            <SimpleSelect
              value={feedBait.baitId}
              onChange={(v) => setFeedBait((fb) => ({ ...fb, baitId: v }))}
              placeholder="None"
              options={[{ value: '', label: 'None' }, ...(settings.baits || []).map((b) => ({ value: b.id, label: b.name }))]}
            />
          </View>
          <View style={s.pickerRow}>
            <Text style={s.pickerLabel}>Dip:</Text>
            <SimpleSelect
              value={feedBait.dipId}
              onChange={(v) => setFeedBait((fb) => ({ ...fb, dipId: v }))}
              placeholder="None"
              options={[{ value: '', label: 'None' }, ...(settings.dips || []).map((d) => ({ value: d.id, label: d.name }))]}
            />
          </View>

          <Text style={s.formLabel}>Hooks</Text>
          {hooks.map((hook, idx) => (
            <View key={idx} style={s.hookCard}>
              <View style={s.hookCardHeader}>
                <Text style={s.hookCardTitle}>Hook {idx + 1}</Text>
                {hooks.length > 1 && (
                  <TouchableOpacity onPress={() => removeHook(idx)} activeOpacity={0.8}>
                    <Text style={s.removeHookText}>Remove</Text>
                  </TouchableOpacity>
                )}
              </View>
              <View style={s.pickerRow}>
                <Text style={s.pickerLabel}>Floaties:</Text>
                <TouchableOpacity style={s.stepperBtn} onPress={() => setFloatieCount(idx, String(Math.max(1, (hook.floaties?.length || 1) - 1)))} activeOpacity={0.8}>
                  <Text style={s.stepperBtnText}>-</Text>
                </TouchableOpacity>
                <TextInput
                  style={[s.formInput, { width: 40, marginHorizontal: 4, textAlign: 'center' }]}
                  keyboardType="numeric"
                  value={String(hook.floaties?.length || 1)}
                  onChangeText={(t) => setFloatieCount(idx, t)}
                />
                <TouchableOpacity style={s.stepperBtn} onPress={() => setFloatieCount(idx, String(Math.min(3, (hook.floaties?.length || 1) + 1)))} activeOpacity={0.8}>
                  <Text style={s.stepperBtnText}>+</Text>
                </TouchableOpacity>
                {(hook.floaties || []).map((f, fi) => (
                  <View key={fi} style={s.floatieCell}>
                    <SimpleSelect
                      value={f.typeId}
                      onChange={(v) => updateFloatieType(idx, fi, v)}
                      placeholder={`#${fi + 1}...`}
                      options={[{ value: '', label: 'None' }, ...(settings.floatieTypes || []).map((ft) => ({ value: ft.id, label: ft.name }))]}
                    />
                  </View>
                ))}
              </View>
            </View>
          ))}
          <TouchableOpacity style={s.addHookBtn} onPress={addHook} activeOpacity={0.8}>
            <Text style={s.addHookBtnText}>+ Add Another Hook</Text>
          </TouchableOpacity>

          {editRodId ? (
            <View style={{ gap: 10, marginTop: 10 }}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity style={[s.addRodBtn, { flex: 1 }]} onPress={handleEditCast} activeOpacity={0.8}>
                  <Text style={s.addRodBtnText}>Cast</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.catchBtn, { flex: 1, paddingVertical: 12 }]} onPress={handleEditCatch} activeOpacity={0.8}>
                  <Text style={s.catchBtnText}>I Caught a Fish</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={[s.newRodBtn, { marginTop: 0 }]} onPress={resetForm} activeOpacity={0.8}>
                <Text style={s.newRodBtnText}>Cancel Edit</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={s.addRodBtn} onPress={handleAddRod} activeOpacity={0.8}>
              <Text style={s.addRodBtnText}>Create Rod</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {catchRodId && (
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>Log Catch</Text>
            <Text style={s.modalLabel}>Species</Text>
            <TextInput style={s.modalInput} placeholder="e.g. Karp, Bass" placeholderTextColor="#607d8b" value={catchSpecies} onChangeText={setCatchSpecies} />
            <Text style={s.modalLabel}>Weight (kg)</Text>
            <TextInput style={s.modalInput} placeholder="e.g. 3.2" placeholderTextColor="#607d8b" keyboardType="numeric" value={catchWeight} onChangeText={setCatchWeight} />
            <View style={s.modalActions}>
              <TouchableOpacity style={[s.modalBtn, s.modalCancel]} onPress={() => setCatchRodId(null)} activeOpacity={0.8}>
                <Text style={s.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.modalBtn, s.modalConfirm]} onPress={confirmCatch} activeOpacity={0.8}>
                <Text style={s.modalConfirmText}>Confirm Catch</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      <Text style={s.sectionTitle}>RECENT ACTIVITY</Text>
      {recentLogs.length === 0 && <Text style={s.emptyText}>No activity yet.</Text>}
      {recentLogs.map((log) => {
        const rodForLog = rods.find((r) => r.id === log.rodId);
        const handleLogReBait = () => {
          if (rodForLog) {
            if (!rodForLog.isActive) toggleRodActive(log.rodId);
          } else {
            addRod({
              name: log.rodName,
              presentations: log.presentations || [],
              hooks: log.hooks || [],
              feedBait: log.feedBait || null,
            });
          }
        };
        const waterTime = log.castTime ? formatDuration(log.castTime, log.timestamp) : null;
        return (
          <View key={log.id} style={s.logCard}>
            <View style={s.logRow}>
              <Text style={s.logCheck}>{log.type === 'catch' ? '✓' : '↻'}</Text>
              <View style={s.logInfo}>
                <Text style={s.logTitle}>
                  {log.type === 'catch' ? (log.species || 'Unknown') + ' (caught)' : log.rodName}
                  {(log.hooks || []).some((h) => h.floaties?.length > 0) && (
                    <Text style={s.logTitleDetail}>    {(log.hooks || []).flatMap((h) => h.floaties || []).map((f) => f.typeName || 'Unknown').join(' + ')}</Text>
                  )}
                  {log.feedBait && (
                    <Text style={s.logTitleDetail}>    {log.feedBait.baitName || 'Feed'}{log.feedBait.dipName ? ` + ${log.feedBait.dipName}` : ''}</Text>
                  )}
                </Text>
                <Text style={s.logMeta}>
                  {log.type === 'catch' && log.weight ? `Weight: ${log.weight} kg    ` : ''}
                  {new Date(log.castTime || log.timestamp).toLocaleString()}
                  {waterTime && `    In water: ${waterTime}`}
                </Text>
              </View>
              <View style={[s.headerActionBtn, s.headerStopBtn, s.logRebaitBtn]} onClick={(e) => { e.stopPropagation(); handleLogReBait(); }}>
                <Text style={s.headerActionText}>↻</Text>
              </View>
              <View style={[s.headerActionBtn, s.headerStopBtn, s.logDeleteBtn]} onClick={(e) => { e.stopPropagation(); removeLog(log.id); }}>
                <Text style={s.headerActionText}>×</Text>
              </View>
              <View style={[s.badgeMini, log.type === 'catch' ? s.badgeCatch : s.badgeRebait]}>
                <Text style={s.badgeMiniText}>{log.type === 'catch' ? 'Catch' : 'Re-bait'}</Text>
              </View>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { padding: 20, maxWidth: 800 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  pageTitle: { fontSize: 28, fontWeight: 'bold', color: '#e0e0e0' },
  profileIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#1e3a5f', alignItems: 'center', justifyContent: 'center' },
  profileIconText: { fontSize: 18 },

  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#00acc1', letterSpacing: 1, marginBottom: 14, marginTop: 8 },
  emptyText: { color: '#607d8b', fontStyle: 'italic', marginBottom: 12 },

  rodCard: { backgroundColor: '#132f4c', borderRadius: 10, borderWidth: 1, borderColor: 'rgba(0,188,212,0.25)', marginBottom: 12, overflow: 'hidden' },
  rodCardExpanded: { borderColor: 'rgba(0,188,212,0.45)' },
  rodHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14 },
  rodHeaderCollapsed: { flexWrap: 'wrap', gap: 8 },
  rodHeaderLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 0 },
  rodIcon: { fontSize: 18, marginRight: 8 },
  rodTitle: { fontSize: 16, fontWeight: '700', color: '#e0e0e0' },
  rodHeaderCenter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rodHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerActionBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  headerCatchBtn: { backgroundColor: '#e65100' },
  headerStopBtn: { backgroundColor: '#455a64' },
  headerActionText: { color: '#fff', fontSize: 14 },
  timerInline: { fontSize: 18, color: '#00acc1', fontWeight: '300', marginLeft: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, marginRight: 10 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  detailsBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, backgroundColor: '#1e3a5f' },
  detailsBtnText: { color: '#90a4ae', fontSize: 12, fontWeight: '600' },

  rodBody: { paddingHorizontal: 14, paddingBottom: 14 },
  rodRow: { flexDirection: 'row', marginBottom: 12 },
  rodImagePlaceholder: { width: 90, height: 70, borderRadius: 8, backgroundColor: '#1e3a5f', alignItems: 'center', justifyContent: 'center', marginRight: 14, borderWidth: 1, borderColor: 'rgba(0,188,212,0.2)' },
  rodImageIcon: { fontSize: 24 },
  rodInfo: { flex: 1, justifyContent: 'center' },
  rodInfoLabel: { fontSize: 13, color: '#90a4ae', marginBottom: 4 },
  rodInfoValue: { color: '#e0e0e0', fontWeight: '600' },

  hooksSection: { marginBottom: 12, padding: 10, backgroundColor: 'rgba(0,0,0,0.15)', borderRadius: 8 },
  hooksTitle: { fontSize: 12, fontWeight: '700', color: '#00acc1', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 1 },
  hookRow: { flexDirection: 'row', marginBottom: 4 },
  hookLabel: { fontSize: 12, color: '#607d8b', width: 60, fontWeight: '600' },
  hookValue: { fontSize: 12, color: '#e0e0e0', flex: 1 },

  timerBlock: { alignItems: 'center', marginVertical: 14, paddingVertical: 10, backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 8 },
  timerBlockInline: { flexDirection: 'row', justifyContent: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, marginVertical: 8, marginHorizontal: 12 },
  timerLabel: { fontSize: 12, color: '#607d8b', marginBottom: 4, textTransform: 'uppercase', letterSpacing: 1 },
  timerValue: { fontSize: 36, fontWeight: '300', color: '#e0e0e0' },
  timerValueInline: { fontSize: 16, fontWeight: '500', color: '#00acc1' },
  timerOverdue: { color: '#ff5252' },
  timerBlockOverdue: { backgroundColor: 'rgba(183,28,28,0.25)' },
  timerValueOverdue: { color: '#ff5252' },

  actionRow: { flexDirection: 'row', marginBottom: 10 },
  actionBtn: { flex: 1, paddingVertical: 14, borderRadius: 8, alignItems: 'center', marginRight: 8 },
  catchBtn: { backgroundColor: '#e65100', marginRight: 8 },
  stopBtn: { backgroundColor: '#455a64', marginRight: 0 },
  catchBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  stopBtnText: { color: '#e0e0e0', fontWeight: '700', fontSize: 14 },

  collapsedActions: { flexDirection: 'column' },
  collapsedActionsExpanded: { flexDirection: 'column' },
  actionRowCollapsed: { flexDirection: 'column' },
  actionBtnCollapsed: { marginRight: 0, marginBottom: 8 },

  alarmSection: { marginBottom: 14, paddingHorizontal: 14 },
  alarmLabel: { fontSize: 12, color: '#00acc1', fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 },
  alarmRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  alarmInput: { backgroundColor: '#132f4c', color: '#e0e0e0', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 6, fontSize: 14, minWidth: 60, textAlign: 'center', borderWidth: 1, borderColor: 'rgba(0,188,212,0.25)' },
  alarmBtn: { backgroundColor: '#1e3a5f', borderRadius: 6, paddingVertical: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: 'rgba(0,188,212,0.25)' },
  alarmBtnClear: { backgroundColor: 'transparent', borderColor: 'rgba(239,83,80,0.4)' },
  alarmBtnText: { color: '#00acc1', fontSize: 12, fontWeight: '600' },
  alarmInfo: { fontSize: 12, color: '#607d8b', marginTop: 4, textTransform: 'uppercase', letterSpacing: 1 },

  rodFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(0,188,212,0.15)' },
  footerText: { color: '#607d8b', fontSize: 12 },
  footerDanger: { color: '#b71c1c' },
  footerEdit: { color: '#fbc02d', fontWeight: '600' },

  newRodBtn: { borderWidth: 1, borderColor: 'rgba(0,188,212,0.3)', borderRadius: 8, padding: 14, alignItems: 'center', marginBottom: 20, marginTop: 4, backgroundColor: '#132f4c' },
  newRodBtnText: { color: '#00acc1', fontWeight: '600', fontSize: 15 },

  formCard: { backgroundColor: '#132f4c', borderRadius: 10, borderWidth: 1, borderColor: 'rgba(0,188,212,0.25)', padding: 16, marginBottom: 20 },
  formTitle: { fontSize: 16, fontWeight: '700', color: '#e0e0e0', marginBottom: 12 },
  formInput: { backgroundColor: '#0d2137', borderWidth: 1, borderColor: 'rgba(0,188,212,0.2)', borderRadius: 8, padding: 12, color: '#e0e0e0', fontSize: 14, marginBottom: 10 },
  formLabel: { fontSize: 13, fontWeight: '600', color: '#90a4ae', marginBottom: 8, marginTop: 4 },
  pickerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  pickerLabel: { fontSize: 13, color: '#90a4ae', width: 70 },
  picker: { flex: 1, backgroundColor: '#0d2137', color: '#e0e0e0', borderWidth: 1, borderColor: 'rgba(0,188,212,0.2)', borderRadius: 8, padding: 10, height: 40 },
  checkboxGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  checkbox: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6, backgroundColor: '#0d2137', borderWidth: 1, borderColor: 'rgba(0,188,212,0.2)' },
  checkboxActive: { backgroundColor: '#00acc1', borderColor: '#00acc1' },
  checkboxText: { color: '#90a4ae', fontSize: 13 },
  checkboxTextActive: { color: '#fff', fontWeight: '600' },

  hookCard: { backgroundColor: '#0d2137', borderRadius: 8, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(0,188,212,0.15)' },
  hookCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  hookCardTitle: { fontSize: 13, fontWeight: '700', color: '#00acc1' },
  removeHookText: { color: '#ef5350', fontSize: 12 },
  addHookBtn: { padding: 10, borderRadius: 6, backgroundColor: '#1e3a5f', alignItems: 'center', marginBottom: 12 },
  addHookBtnText: { color: '#00acc1', fontSize: 13, fontWeight: '600' },
  submitBtn: { backgroundColor: '#00acc1', padding: 14, borderRadius: 8, alignItems: 'center', marginTop: 4 },
  submitBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },

  quickAddToggle: { padding: 10, borderRadius: 6, backgroundColor: '#1e3a5f', alignItems: 'center', marginBottom: 10, marginTop: 4 },
  quickAddToggleText: { color: '#00acc1', fontSize: 13, fontWeight: '600' },
  quickAddCard: { backgroundColor: '#0d2137', borderRadius: 8, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(0,188,212,0.15)' },
  quickAddTitle: { fontSize: 13, fontWeight: '700', color: '#00acc1', marginBottom: 10 },

  selectField: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#0d2137', borderWidth: 1, borderColor: 'rgba(0,188,212,0.2)', borderRadius: 8, padding: 10, height: 40 },
  selectText: { color: '#e0e0e0', fontSize: 14, flex: 1 },
  selectArrow: { color: '#90a4ae', fontSize: 12 },
  selectDropdown: { backgroundColor: '#0d2137', borderWidth: 1, borderColor: 'rgba(0,188,212,0.3)', borderRadius: 8, marginTop: 4, overflow: 'hidden', zIndex: 50 },
  selectOption: { padding: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(0,188,212,0.1)' },
  selectOptionActive: { backgroundColor: 'rgba(0,172,193,0.15)' },
  selectOptionText: { color: '#e0e0e0', fontSize: 14 },
  selectOptionTextActive: { color: '#00acc1', fontWeight: '600' },

  stepperBtn: { backgroundColor: '#1e3a5f', borderRadius: 6, width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(0,188,212,0.25)' },
  stepperBtnText: { color: '#00acc1', fontSize: 18, fontWeight: '700', lineHeight: 22 },
  floatieCell: { flex: 1, minWidth: 0, marginLeft: 6 },

  modalOverlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 20 },
  modalCard: { backgroundColor: '#132f4c', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(0,188,212,0.3)', padding: 24, width: '100%', maxWidth: 400 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#e0e0e0', marginBottom: 16 },
  modalLabel: { fontSize: 13, color: '#90a4ae', marginBottom: 6 },
  modalInput: { backgroundColor: '#0d2137', borderWidth: 1, borderColor: 'rgba(0,188,212,0.2)', borderRadius: 8, padding: 12, color: '#e0e0e0', fontSize: 16, marginBottom: 16 },
  modalActions: { flexDirection: 'row' },
  modalBtn: { flex: 1, padding: 12, borderRadius: 8, alignItems: 'center', marginRight: 8 },
  modalCancel: { backgroundColor: '#455a64', marginRight: 8 },
  modalConfirm: { backgroundColor: '#e65100', marginRight: 0 },
  modalCancelText: { color: '#e0e0e0', fontWeight: '600' },
  modalConfirmText: { color: '#fff', fontWeight: '700' },

  logCard: { backgroundColor: '#132f4c', borderRadius: 10, borderWidth: 1, borderColor: 'rgba(0,188,212,0.15)', padding: 14, marginBottom: 10 },
  logRow: { flexDirection: 'row', alignItems: 'center' },
  logCheck: { fontSize: 16, color: '#43a047', marginRight: 10, fontWeight: '700' },
  logInfo: { flex: 1 },
  logTitle: { fontSize: 15, fontWeight: '600', color: '#e0e0e0' },
  logTitleDetail: { fontSize: 13, fontWeight: '400', color: '#607d8b' },
  logMeta: { fontSize: 12, color: '#607d8b', marginTop: 4 },
  badgeMini: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  badgeCatch: { backgroundColor: '#2e7d32' },
  badgeRebait: { backgroundColor: '#455a64' },
  badgeMiniText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  logRebaitBtn: { marginRight: 8, paddingHorizontal: 12, paddingVertical: 8 },
  logDeleteBtn: { marginRight: 8, paddingHorizontal: 12, paddingVertical: 8 },
  startSessionBtn: { marginTop: 8, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 6, backgroundColor: '#1e3a5f', borderWidth: 1, borderColor: 'rgba(0,188,212,0.25)', alignSelf: 'flex-start' },
  startSessionBtnText: { color: '#00acc1', fontSize: 12, fontWeight: '600' },
  logDetails: { paddingHorizontal: 14, paddingBottom: 12, borderTopWidth: 1, borderTopColor: 'rgba(0,188,212,0.08)', marginTop: 8 },
  logDetailRow: { flexDirection: 'row', marginBottom: 4 },
  logDetailLabel: { color: '#607d8b', fontSize: 12, fontWeight: '600', width: 90 },
  logDetailValue: { color: '#e0e0e0', fontSize: 12, flex: 1 },
});
