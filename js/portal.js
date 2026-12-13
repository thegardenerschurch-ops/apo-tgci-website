/* ==========================================================================
   APO MINISTRIES & TGCI — Signed-In Member Portal Controller
   Features:
     - Member Profile (Name, DOB, Birthday Reminder & Celebration, Location)
     - Profile Picture Upload (Supabase Storage 'avatars', strictly <= 5 MB)
     - Upcoming Events Calendar (Recurring TGCI Services + DB Events + Birthday)
     - Personal Reminders (CRUD synced with Supabase)
     - Interactive Bible Quiz (3 Scripture tracks + saved score history)
     - Private Member Tithes Tracker (per-member RLS)
     - Anonymous & Named Prayer Requests
   ========================================================================== */

(function () {
  'use strict';

  const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB strict limit
  const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

  const QUIZ_BANK = {
    seed_harvest: {
      title: 'Seed to Harvest & Faith',
      questions: [
        {
          q: 'In the Parable of the Sower (Matthew 13), what happened to the seed that fell on good soil?',
          options: [
            'It withered quickly in the sun',
            'It produced a crop — a hundred, sixty, or thirty times what was sown',
            'It was choked out by thorns',
            'Birds came and ate it immediately',
          ],
          answer: 1,
          verse: 'Matthew 13:8 — Good soil represents the heart that hears the Word, understands it, and bears lasting fruit.',
        },
        {
          q: 'According to Hebrews 11:1, faith is confidence in what we hope for and assurance about what?',
          options: [
            'What we can measure',
            'What we do not see',
            'What we have already achieved',
            'What others promise us',
          ],
          answer: 1,
          verse: 'Hebrews 11:1 — Faith anchors our hearts in God’s faithfulness even before the harvest becomes visible.',
        },
        {
          q: 'In Galatians 6:9, Paul encourages believers not to become weary in doing good, because at the proper time we will reap a harvest if we do not what?',
          options: ['Give up', 'Travel far', 'Speak loudly', 'Wait alone'],
          answer: 0,
          verse: 'Galatians 6:9 — Perseverance in righteous sowing always leads to a divinely appointed harvest.',
        },
        {
          q: 'In John 15:5, Jesus declares: "I am the vine; you are the..."',
          options: ['Roots', 'Branches', 'Seeds', 'Harvesters'],
          answer: 1,
          verse: 'John 15:5 — Remaining connected to Christ is the secret to bearing much fruit.',
        },
        {
          q: 'Which book of the Bible contains the promise: "As long as the earth endures, seedtime and harvest... will never cease"?',
          options: ['Exodus', 'Psalms', 'Genesis', 'Proverbs'],
          answer: 2,
          verse: 'Genesis 8:22 — God’s covenant of seedtime and harvest stands firm across every generation.',
        },
      ],
    },
    life_of_jesus: {
      title: 'Life of Jesus',
      questions: [
        {
          q: 'Where did Jesus perform His first recorded miracle of turning water into wine?',
          options: ['Capernaum', 'Cana in Galilee', 'Bethlehem', 'Nazareth'],
          answer: 1,
          verse: 'John 2:1-11 — At a wedding in Cana of Galilee, Jesus revealed His glory and His disciples believed in Him.',
        },
        {
          q: 'In the Beatitudes (Matthew 5:8), who did Jesus say will see God?',
          options: ['The pure in heart', 'The wealthy', 'The eloquent', 'The mighty'],
          answer: 0,
          verse: 'Matthew 5:8 — "Blessed are the pure in heart, for they will see God."',
        },
        {
          q: 'How many loaves and fish did Jesus use to feed the five thousand men (plus women and children)?',
          options: [
            'Seven loaves and three fish',
            'Five loaves and two fish',
            'Three loaves and five fish',
            'Twelve loaves and two fish',
          ],
          answer: 1,
          verse: 'Matthew 14:17-20 — Little becomes abundant when placed in the Master’s hands with thanksgiving.',
        },
        {
          q: 'Which disciple stepped out of the boat and walked on water toward Jesus?',
          options: ['John', 'Andrew', 'Peter', 'James'],
          answer: 2,
          verse: 'Matthew 14:28-29 — Keeping our eyes fixed on Jesus enables us to walk above every storm.',
        },
        {
          q: 'What did Jesus command His followers to do in the Great Commission (Matthew 28:19)?',
          options: [
            'Build a temple in every city',
            'Go and make disciples of all nations',
            'Stay permanently in Jerusalem',
            'Write seven letters to Rome',
          ],
          answer: 1,
          verse: 'Matthew 28:19 — Bringing the Total Gospel to the Total Man flows directly from Christ’s Great Commission.',
        },
      ],
    },
    old_testament: {
      title: 'Old Testament Foundations',
      questions: [
        {
          q: 'In Psalm 23:1, David opens with which beloved declaration?',
          options: [
            'The Lord is my light and my salvation',
            'The Lord is my shepherd, I lack nothing',
            'The Lord is my fortress and my shield',
            'The Lord reigns forever and ever',
          ],
          answer: 1,
          verse: 'Psalm 23:1 — God personally tends, guides, and provides for His flock.',
        },
        {
          q: 'Which prophet spoke the promise of bringing the whole tithe into the storehouse so God would open the floodgates of heaven?',
          options: ['Isaiah', 'Jeremiah', 'Malachi', 'Daniel'],
          answer: 2,
          verse: 'Malachi 3:10 — Faithful stewardship invites God’s abundant blessing and protection.',
        },
        {
          q: 'Who was chosen by God to lead Israel into the Promised Land after Moses?',
          options: ['Caleb', 'Joshua', 'Aaron', 'Gideon'],
          answer: 1,
          verse: 'Joshua 1:1-9 — "Be strong and courageous... for the Lord your God will be with you wherever you go."',
        },
        {
          q: 'According to Proverbs 3:5, we are to trust in the Lord with all our heart and lean not on what?',
          options: ['Our own understanding', 'Chariots and horses', 'Gold and silver', 'The counsel of kings'],
          answer: 0,
          verse: 'Proverbs 3:5-6 — Acknowledging God in all our ways guarantees He will make our paths straight.',
        },
        {
          q: 'How many days did God take to create the heavens, the earth, and everything in them before resting on the seventh?',
          options: ['Five days', 'Six days', 'Seven days', 'Three days'],
          answer: 1,
          verse: 'Genesis 1:31–2:2 — God created all things in six days and blessed the seventh day as a day of rest.',
        },
      ],
    },
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toIsoDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatDisplayDate(iso) {
    if (!iso) return '';
    const parts = iso.split('-').map(Number);
    if (parts.length !== 3) return iso;
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatCurrency(amount, currency) {
    const symbols = { NGN: '₦', USD: '$', GBP: '£', EUR: '€' };
    const sym = symbols[currency] || `${currency} `;
    return `${sym}${Number(amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function consumePendingProfile() {
    try {
      const raw = sessionStorage.getItem('apo_pending_profile');
      if (!raw) return null;
      sessionStorage.removeItem('apo_pending_profile');
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }

  function computeBirthdayInfo(dobIso) {
    if (!dobIso || !/^\d{4}-\d{2}-\d{2}$/.test(dobIso)) return null;
    const [, mStr, dStr] = dobIso.split('-');
    const month = Number(mStr) - 1;
    const day = Number(dStr);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let next = new Date(today.getFullYear(), month, day);
    if (next < today) {
      next = new Date(today.getFullYear() + 1, month, day);
    }
    const diffDays = Math.round((next - today) / 86400000);
    const label = next.toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
    return { isToday: diffDays === 0, daysUntil: diffDays, label, month, day };
  }

  function initMemberPortal() {
    const memberPanel = document.querySelector('[data-member-panel]');
    if (!memberPanel) return;

    const helpers = () => window.__apoAuthHelpers || {};

    let currentUser = null;
    let sb = null;
    let currentProfile = null;
    let churchEvents = [];
    let memberReminders = [];
    let memberTithes = [];
    let quizHistory = [];

    // Calendar view state
    const todayDate = new Date();
    let calYear = todayDate.getFullYear();
    let calMonth = todayDate.getMonth();
    let selectedIsoDate = null;

    // Quiz state
    let activeQuizTopic = 'seed_harvest';
    let quizIndex = 0;
    let quizScore = 0;
    let quizAnswered = false;

    // DOM references
    const portalTabs = Array.from(memberPanel.querySelectorAll('[data-portal-tab]'));
    const portalSections = Array.from(memberPanel.querySelectorAll('[data-portal-section]'));
    const memberNameEl = memberPanel.querySelector('[data-member-name]');
    const memberLocationEl = memberPanel.querySelector('[data-member-location]');
    const memberLocationSep = memberPanel.querySelector('[data-member-location-sep]');
    const memberAvatarEl = memberPanel.querySelector('[data-member-avatar]');
    const profileAvatarPreview = memberPanel.querySelector('[data-profile-avatar-preview]');
    const avatarInput = memberPanel.querySelector('[data-avatar-input]');
    const avatarBtnLabel = memberPanel.querySelector('[data-avatar-btn-label]');
    const avatarFeedback = memberPanel.querySelector('[data-avatar-feedback]');
    const profileForm = memberPanel.querySelector('[data-profile-form]');
    const profileFeedback = memberPanel.querySelector('[data-profile-feedback]');
    const birthdayBanner = memberPanel.querySelector('[data-birthday-banner]');
    const birthdayKicker = memberPanel.querySelector('[data-birthday-kicker]');
    const birthdayText = memberPanel.querySelector('[data-birthday-text]');

    // Stats
    const statReminders = memberPanel.querySelector('[data-stat-reminders]');
    const statTithes = memberPanel.querySelector('[data-stat-tithes]');
    const statQuiz = memberPanel.querySelector('[data-stat-quiz]');

    // Calendar & Reminders
    const calMonthLabel = memberPanel.querySelector('[data-cal-month-label]');
    const calGrid = memberPanel.querySelector('[data-cal-grid]');
    const calSelectedTitle = memberPanel.querySelector('[data-cal-selected-title]');
    const calEventsList = memberPanel.querySelector('[data-cal-events-list]');
    const reminderForm = memberPanel.querySelector('[data-reminder-form]');
    const reminderFeedback = memberPanel.querySelector('[data-reminder-feedback]');
    const remindersList = memberPanel.querySelector('[data-reminders-list]');

    // Quiz
    const quizTopicBtns = Array.from(memberPanel.querySelectorAll('[data-quiz-topic]'));
    const quizStage = memberPanel.querySelector('[data-quiz-stage]');
    const quizSummary = memberPanel.querySelector('[data-quiz-summary]');
    const quizCounter = memberPanel.querySelector('[data-quiz-counter]');
    const quizScoreLive = memberPanel.querySelector('[data-quiz-score-live]');
    const quizBar = memberPanel.querySelector('[data-quiz-bar]');
    const quizQuestionEl = memberPanel.querySelector('[data-quiz-question]');
    const quizOptionsEl = memberPanel.querySelector('[data-quiz-options]');
    const quizExplanationEl = memberPanel.querySelector('[data-quiz-explanation]');
    const quizNextBtn = memberPanel.querySelector('[data-quiz-next]');
    const quizFinalScoreEl = memberPanel.querySelector('[data-quiz-final-score]');
    const quizFinalMsgEl = memberPanel.querySelector('[data-quiz-final-msg]');
    const quizRestartBtn = memberPanel.querySelector('[data-quiz-restart]');
    const quizHistoryList = memberPanel.querySelector('[data-quiz-history]');

    // Tithes
    const titheForm = memberPanel.querySelector('[data-tithe-form]');
    const titheFeedback = memberPanel.querySelector('[data-tithe-feedback]');
    const titheTotalsEl = memberPanel.querySelector('[data-tithe-totals]');
    const tithesList = memberPanel.querySelector('[data-tithes-list]');

    // Prayer
    const prayerForm = memberPanel.querySelector('[data-prayer-form]');
    const prayerAnonToggle = memberPanel.querySelector('[data-prayer-anon-toggle]');
    const prayerAnonNote = memberPanel.querySelector('[data-prayer-anon-note]');
    const prayerFeedback = memberPanel.querySelector('[data-prayer-feedback]');
    const prayerHistoryList = memberPanel.querySelector('[data-prayer-history]');

    // Default date inputs to today
    const todayIso = toIsoDate(todayDate);
    if (reminderForm) {
      const remDate = reminderForm.querySelector('[name="reminder_date"]');
      if (remDate && !remDate.value) remDate.value = todayIso;
    }
    if (titheForm) {
      const tDate = titheForm.querySelector('[name="tithe_date"]');
      if (tDate && !tDate.value) tDate.value = todayIso;
    }

    function switchPortalTab(tabName) {
      portalTabs.forEach((btn) => {
        const active = btn.dataset.portalTab === tabName;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      portalSections.forEach((sec) => {
        sec.hidden = sec.dataset.portalSection !== tabName;
      });
    }

    portalTabs.forEach((btn) => {
      btn.addEventListener('click', () => switchPortalTab(btn.dataset.portalTab));
    });

    memberPanel.querySelectorAll('[data-portal-jump]').forEach((btn) => {
      btn.addEventListener('click', () => switchPortalTab(btn.dataset.portalJump));
    });

    // =========================================================================
    // 1. PROFILE, AVATAR (<= 5 MB), AND BIRTHDAY CELEBRATION
    // =========================================================================
    function renderAvatarEverywhere(avatarUrl, name) {
      const initials = (helpers().getInitials || (() => 'M'))(name);
      [memberAvatarEl, profileAvatarPreview].forEach((el) => {
        if (!el) return;
        if (avatarUrl) {
          el.innerHTML = `<img src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(name)}" referrerpolicy="no-referrer">`;
        } else {
          el.textContent = initials;
        }
      });
    }

    function renderBirthdayBanner(profile) {
      if (!birthdayBanner) return;
      const dob = profile?.date_of_birth;
      const optIn = profile?.birthday_celebration_opt_in !== false;
      const displayName = profile?.full_name || (helpers().getDisplayName ? helpers().getDisplayName(currentUser) : 'Member');

      birthdayBanner.classList.remove('birthday-banner--today');
      if (!dob) {
        birthdayBanner.hidden = false;
        if (birthdayKicker) birthdayKicker.textContent = 'BIRTHDAY REMINDER & CELEBRATION';
        if (birthdayText) {
          birthdayText.textContent =
            'Add your Date of Birth in Profile so TGCI can send you a birthday reminder and celebrate your special day.';
        }
        return;
      }

      const info = computeBirthdayInfo(dob);
      if (!info) {
        birthdayBanner.hidden = true;
        return;
      }

      birthdayBanner.hidden = false;
      if (info.isToday) {
        birthdayBanner.classList.add('birthday-banner--today');
        if (birthdayKicker) birthdayKicker.textContent = 'HAPPY BIRTHDAY CELEBRATION!';
        if (birthdayText) {
          birthdayText.textContent = `Happy Birthday, ${displayName}! The entire APO Ministries & TGCI family celebrates you today — may your new year overflow from seed to harvest.`;
        }
      } else if (optIn) {
        if (birthdayKicker) birthdayKicker.textContent = 'BIRTHDAY REMINDER & CELEBRATION ACTIVE';
        if (birthdayText) {
          const dayWord = info.daysUntil === 1 ? 'day' : 'days';
          birthdayText.textContent = `Your next birthday celebration is on ${info.label} (in ${info.daysUntil} ${dayWord}). Your birthday is marked on your portal calendar.`;
        }
      } else {
        if (birthdayKicker) birthdayKicker.textContent = 'BIRTHDAY SAVED';
        if (birthdayText) {
          birthdayText.textContent = `Birthday saved (${info.label}). Enable Birthday Reminder & Celebration in Profile anytime to opt back in.`;
        }
      }
    }

    function applyProfileToUI(profile) {
      currentProfile = profile;
      const fallbackName = helpers().getDisplayName ? helpers().getDisplayName(currentUser) : 'Member';
      const name = profile?.full_name || fallbackName;
      const location = profile?.location || '';
      const avatarUrl = profile?.avatar_url || currentUser?.user_metadata?.avatar_url || currentUser?.user_metadata?.picture || '';

      if (memberNameEl) memberNameEl.textContent = name;
      if (memberLocationEl) memberLocationEl.textContent = location;
      if (memberLocationSep) memberLocationSep.hidden = !location;
      renderAvatarEverywhere(avatarUrl, name);

      // Update header pill first name
      document.querySelectorAll('[data-signin-label]').forEach((el) => {
        el.textContent = name.split(' ')[0] || 'Member';
      });

      if (profileForm) {
        profileForm.querySelector('[name="full_name"]').value = name;
        profileForm.querySelector('[name="date_of_birth"]').value = profile?.date_of_birth || '';
        profileForm.querySelector('[name="location"]').value = location;
        const bdayCheck = profileForm.querySelector('[name="birthday_celebration_opt_in"]');
        if (bdayCheck) bdayCheck.checked = profile?.birthday_celebration_opt_in !== false;
      }

      renderBirthdayBanner(profile);
      renderCalendar();
    }

    async function loadProfile() {
      if (!sb || !currentUser) return;
      const pending = consumePendingProfile();
      const { data, error } = await sb
        .from('profiles')
        .select('*')
        .eq('id', currentUser.id)
        .maybeSingle();

      const meta = currentUser.user_metadata || {};
      let profile = data || {
        id: currentUser.id,
        full_name: meta.full_name || meta.name || currentUser.email?.split('@')[0] || 'Member',
        email: currentUser.email || '',
        date_of_birth: meta.date_of_birth || null,
        birthday_celebration_opt_in: meta.birthday_celebration_opt_in !== false,
        location: meta.location || '',
        avatar_url: meta.avatar_url || meta.picture || null,
      };

      // Merge any pending details collected right before Google + Passkey redirect
      const needsSync =
        !data ||
        (pending &&
          ((pending.full_name && !profile.full_name) ||
            (pending.date_of_birth && !profile.date_of_birth) ||
            (pending.location && !profile.location)));

      if (pending) {
        if (pending.full_name && (!data || !data.full_name)) profile.full_name = pending.full_name;
        if (pending.date_of_birth && (!data || !data.date_of_birth)) profile.date_of_birth = pending.date_of_birth;
        if (pending.location && (!data || !data.location)) profile.location = pending.location;
        if (typeof pending.birthday_celebration_opt_in === 'boolean' && !data) {
          profile.birthday_celebration_opt_in = pending.birthday_celebration_opt_in;
        }
      }

      if (needsSync && !error) {
        const { data: saved } = await sb
          .from('profiles')
          .upsert(
            {
              id: currentUser.id,
              full_name: profile.full_name,
              email: currentUser.email,
              date_of_birth: profile.date_of_birth || null,
              birthday_celebration_opt_in: profile.birthday_celebration_opt_in !== false,
              location: profile.location || null,
              avatar_url: profile.avatar_url || null,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'id' }
          )
          .select()
          .maybeSingle();
        if (saved) profile = saved;
      }

      applyProfileToUI(profile);
    }

    if (profileForm) {
      profileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!sb || !currentUser) return;
        const setStatus = helpers().setStatus || (() => {});
        const setBusy = helpers().setBusy || (() => {});
        const submitBtn = profileForm.querySelector('button[type="submit"]');

        const full_name = profileForm.querySelector('[name="full_name"]').value.trim();
        const date_of_birth = profileForm.querySelector('[name="date_of_birth"]').value || null;
        const location = profileForm.querySelector('[name="location"]').value.trim() || null;
        const birthday_celebration_opt_in = Boolean(
          profileForm.querySelector('[name="birthday_celebration_opt_in"]')?.checked
        );

        setStatus(profileFeedback, '', false);
        setBusy(submitBtn, true, 'Saving profile...');

        const { data, error } = await sb
          .from('profiles')
          .upsert(
            {
              id: currentUser.id,
              email: currentUser.email,
              full_name,
              date_of_birth,
              birthday_celebration_opt_in,
              location,
              avatar_url: currentProfile?.avatar_url || null,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'id' }
          )
          .select()
          .single();

        // Keep auth metadata in sync too
        if (!error) {
          await sb.auth.updateUser({
            data: { full_name, date_of_birth, birthday_celebration_opt_in, location },
          });
        }

        setBusy(submitBtn, false);
        if (error) {
          setStatus(profileFeedback, error.message || 'Could not save profile details.', true);
        } else {
          applyProfileToUI(data);
          setStatus(profileFeedback, 'Profile & birthday celebration settings saved.', false);
        }
      });
    }

    if (avatarInput) {
      avatarInput.addEventListener('change', async () => {
        const setStatus = helpers().setStatus || (() => {});
        setStatus(avatarFeedback, '', false);
        const file = avatarInput.files?.[0];
        if (!file || !sb || !currentUser) return;

        if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
          setStatus(avatarFeedback, 'Please select a JPG, PNG, WebP, or GIF image.', true);
          avatarInput.value = '';
          return;
        }

        if (file.size > MAX_AVATAR_BYTES) {
          const mb = (file.size / (1024 * 1024)).toFixed(2);
          setStatus(avatarFeedback, `Selected file is ${mb} MB. Profile picture must not be more than 5 MB.`, true);
          avatarInput.value = '';
          return;
        }

        const extMap = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
        const ext = extMap[file.type] || 'jpg';
        const filePath = `${currentUser.id}/avatar.${ext}`;

        if (avatarBtnLabel) avatarBtnLabel.textContent = 'Uploading photo...';
        avatarInput.disabled = true;

        const { error: uploadErr } = await sb.storage.from('avatars').upload(filePath, file, {
          upsert: true,
          contentType: file.type,
          cacheControl: '3600',
        });

        if (uploadErr) {
          if (avatarBtnLabel) avatarBtnLabel.textContent = 'Choose Photo (Max 5 MB)';
          avatarInput.disabled = false;
          avatarInput.value = '';
          setStatus(avatarFeedback, uploadErr.message || 'Photo upload failed.', true);
          return;
        }

        const { data: pub } = sb.storage.from('avatars').getPublicUrl(filePath);
        const avatarUrl = `${pub.publicUrl}?t=${Date.now()}`;

        const { data: updated, error: profErr } = await sb
          .from('profiles')
          .upsert(
            {
              id: currentUser.id,
              email: currentUser.email,
              full_name: currentProfile?.full_name || helpers().getDisplayName(currentUser),
              avatar_url: avatarUrl,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'id' }
          )
          .select()
          .single();

        await sb.auth.updateUser({ data: { avatar_url: avatarUrl } });

        if (avatarBtnLabel) avatarBtnLabel.textContent = 'Choose Photo (Max 5 MB)';
        avatarInput.disabled = false;
        avatarInput.value = '';

        if (profErr) {
          setStatus(avatarFeedback, profErr.message || 'Uploaded image but could not update profile.', true);
        } else {
          applyProfileToUI(updated);
          setStatus(avatarFeedback, 'Profile picture updated successfully!', false);
        }
      });
    }

    // =========================================================================
    // 2. UPCOMING EVENTS CALENDAR & PERSONAL REMINDERS
    // =========================================================================
    function buildMonthItems(year, month) {
      const items = [];
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      // Recurring TGCI weekly gatherings
      for (let d = 1; d <= daysInMonth; d++) {
        const dt = new Date(year, month, d);
        const iso = toIsoDate(dt);
        if (dt.getDay() === 0) {
          items.push({
            type: 'event',
            date: iso,
            title: 'TGCI Sunday Celebration Service',
            time: '08:00 AM',
            location: "Behind TSB, Idye, Makurdi",
            category: 'Sunday Service',
          });
        } else if (dt.getDay() === 3) {
          items.push({
            type: 'event',
            date: iso,
            title: 'Midweek Word & Prayer Service',
            time: '05:30 PM',
            location: "Behind TSB, Idye, Makurdi",
            category: 'Midweek Service',
          });
        }
      }

      // Special events from Supabase public.church_events
      churchEvents.forEach((ev) => {
        if (!ev.event_date) return;
        const [ey, em] = ev.event_date.split('-').map(Number);
        if (ey === year && em - 1 === month) {
          items.push({
            type: 'event',
            date: ev.event_date,
            title: ev.title,
            time: ev.event_time || '',
            location: ev.location || '',
            category: ev.category || 'Special Event',
            description: ev.description || '',
          });
        }
      });

      // Member's personal reminders
      memberReminders.forEach((rem) => {
        if (!rem.reminder_date) return;
        const [ry, rm] = rem.reminder_date.split('-').map(Number);
        if (ry === year && rm - 1 === month) {
          items.push({
            type: 'reminder',
            date: rem.reminder_date,
            title: rem.title,
            time: rem.reminder_time || '',
            category: rem.category || 'Personal',
            is_completed: rem.is_completed,
          });
        }
      });

      // Member's Birthday marker
      const bday = computeBirthdayInfo(currentProfile?.date_of_birth);
      if (bday && bday.month === month) {
        const bIso = `${year}-${String(month + 1).padStart(2, '0')}-${String(bday.day).padStart(2, '0')}`;
        items.push({
          type: 'birthday',
          date: bIso,
          title: `${currentProfile?.full_name || 'Your'}'s Birthday Celebration`,
          time: 'All Day',
          category: 'Birthday',
        });
      }

      return items;
    }

    function renderDayEventsList(monthItems) {
      if (!calEventsList) return;
      let displayItems = [];

      if (selectedIsoDate) {
        if (calSelectedTitle) calSelectedTitle.textContent = `Schedule for ${formatDisplayDate(selectedIsoDate)}`;
        displayItems = monthItems.filter((it) => it.date === selectedIsoDate);
      } else {
        if (calSelectedTitle) calSelectedTitle.textContent = 'Upcoming Events This Month';
        displayItems = monthItems
          .filter((it) => it.date >= todayIso && (it.type === 'event' || it.type === 'birthday'))
          .sort((a, b) => a.date.localeCompare(b.date))
          .slice(0, 6);
        if (!displayItems.length) {
          displayItems = monthItems
            .filter((it) => it.type === 'event' || it.type === 'birthday')
            .sort((a, b) => a.date.localeCompare(b.date))
            .slice(0, 5);
        }
      }

      if (!displayItems.length) {
        calEventsList.innerHTML = '<li class="passkey-empty">No events scheduled for this day. Add a personal reminder on the right!</li>';
        return;
      }

      calEventsList.innerHTML = '';
      displayItems.forEach((it) => {
        const li = document.createElement('li');
        li.className = `cal-event-row cal-event-row--${it.type}`;
        li.innerHTML = `
          <div class="cal-event-row__main">
            <span class="cal-event-row__tag">${escapeHtml(it.category)}</span>
            <strong class="cal-event-row__title">${escapeHtml(it.title)}</strong>
            <span class="cal-event-row__meta">${escapeHtml(formatDisplayDate(it.date))}${it.time ? ` &bull; ${escapeHtml(it.time)}` : ''}${it.location ? ` &bull; ${escapeHtml(it.location)}` : ''}</span>
            ${it.description ? `<p class="cal-event-row__desc">${escapeHtml(it.description)}</p>` : ''}
          </div>
          ${
            it.type === 'event' || it.type === 'birthday'
              ? '<button type="button" class="animated-link cal-event-row__remind" data-quick-remind>+ Remind Me</button>'
              : ''
          }
        `;
        const quickBtn = li.querySelector('[data-quick-remind]');
        if (quickBtn) {
          quickBtn.addEventListener('click', () => {
            addReminderQuick(it.title, it.date, it.type === 'birthday' ? 'Birthday' : 'Church Event', quickBtn);
          });
        }
        calEventsList.appendChild(li);
      });
    }

    function renderCalendar() {
      if (!calGrid) return;
      const monthDate = new Date(calYear, calMonth, 1);
      if (calMonthLabel) {
        calMonthLabel.textContent = monthDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      }

      const firstWeekday = monthDate.getDay();
      const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
      const monthItems = buildMonthItems(calYear, calMonth);

      const byDate = {};
      monthItems.forEach((it) => {
        if (!byDate[it.date]) byDate[it.date] = { event: false, reminder: false, birthday: false };
        byDate[it.date][it.type] = true;
      });

      calGrid.innerHTML = '';
      for (let pad = 0; pad < firstWeekday; pad++) {
        const empty = document.createElement('span');
        empty.className = 'cal-cell cal-cell--empty';
        calGrid.appendChild(empty);
      }

      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const flags = byDate[iso] || {};
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cal-cell';
        if (iso === todayIso) btn.classList.add('is-today');
        if (iso === selectedIsoDate) btn.classList.add('is-selected');

        const dots = [
          flags.event ? '<i class="cal-dot cal-dot--event"></i>' : '',
          flags.reminder ? '<i class="cal-dot cal-dot--reminder"></i>' : '',
          flags.birthday ? '<i class="cal-dot cal-dot--birthday"></i>' : '',
        ].join('');

        btn.innerHTML = `<span class="cal-cell__num">${d}</span><span class="cal-cell__dots">${dots}</span>`;
        btn.addEventListener('click', () => {
          selectedIsoDate = selectedIsoDate === iso ? null : iso;
          if (reminderForm && selectedIsoDate) {
            const remDate = reminderForm.querySelector('[name="reminder_date"]');
            if (remDate) remDate.value = selectedIsoDate;
          }
          renderCalendar();
        });
        calGrid.appendChild(btn);
      }

      renderDayEventsList(monthItems);
    }

    memberPanel.querySelector('[data-cal-prev]')?.addEventListener('click', () => {
      calMonth -= 1;
      if (calMonth < 0) {
        calMonth = 11;
        calYear -= 1;
      }
      selectedIsoDate = null;
      renderCalendar();
    });

    memberPanel.querySelector('[data-cal-next]')?.addEventListener('click', () => {
      calMonth += 1;
      if (calMonth > 11) {
        calMonth = 0;
        calYear += 1;
      }
      selectedIsoDate = null;
      renderCalendar();
    });

    memberPanel.querySelector('[data-cal-today]')?.addEventListener('click', () => {
      const now = new Date();
      calYear = now.getFullYear();
      calMonth = now.getMonth();
      selectedIsoDate = todayIso;
      renderCalendar();
    });

    async function loadChurchEvents() {
      if (!sb || !currentUser) return;
      const { data } = await sb
        .from('church_events')
        .select('*')
        .order('event_date', { ascending: true });
      churchEvents = Array.isArray(data) ? data : [];
      renderCalendar();
    }

    function renderRemindersList() {
      if (!remindersList) return;
      const upcomingActive = memberReminders.filter((r) => !r.is_completed);
      if (statReminders) statReminders.textContent = String(upcomingActive.length);

      if (!memberReminders.length) {
        remindersList.innerHTML = '<li class="passkey-empty">No reminders saved yet. Add one above or click "+ Remind Me" on any calendar event.</li>';
        return;
      }

      remindersList.innerHTML = '';
      memberReminders.forEach((rem) => {
        const li = document.createElement('li');
        li.className = `portal-list__item ${rem.is_completed ? 'is-completed' : ''}`;
        li.innerHTML = `
          <label class="portal-list__check">
            <input type="checkbox" ${rem.is_completed ? 'checked' : ''} data-toggle-rem>
            <div>
              <div class="portal-list__title">${escapeHtml(rem.title)}</div>
              <div class="portal-list__meta">${escapeHtml(rem.category)} &bull; ${escapeHtml(formatDisplayDate(rem.reminder_date))}${rem.reminder_time ? ` &bull; ${escapeHtml(rem.reminder_time)}` : ''}</div>
            </div>
          </label>
          <button type="button" class="animated-link passkey-item__remove" data-del-rem>Delete</button>
        `;
        li.querySelector('[data-toggle-rem]').addEventListener('change', async (e) => {
          const checked = e.currentTarget.checked;
          await sb.from('member_reminders').update({ is_completed: checked }).eq('id', rem.id);
          loadReminders();
        });
        li.querySelector('[data-del-rem]').addEventListener('click', async () => {
          await sb.from('member_reminders').delete().eq('id', rem.id);
          loadReminders();
        });
        remindersList.appendChild(li);
      });
    }

    async function loadReminders() {
      if (!sb || !currentUser) return;
      const { data } = await sb
        .from('member_reminders')
        .select('*')
        .eq('user_id', currentUser.id)
        .order('reminder_date', { ascending: true });
      memberReminders = Array.isArray(data) ? data : [];
      renderRemindersList();
      renderCalendar();
    }

    async function addReminderQuick(title, date, category, triggerBtn) {
      if (!sb || !currentUser) return;
      if (triggerBtn) triggerBtn.textContent = 'Saving...';
      const { error } = await sb.from('member_reminders').insert({
        user_id: currentUser.id,
        title,
        reminder_date: date,
        category: category || 'Church Event',
      });
      if (triggerBtn) triggerBtn.textContent = error ? 'Error' : 'Saved ✓';
      if (!error) loadReminders();
    }

    if (reminderForm) {
      reminderForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!sb || !currentUser) return;
        const setStatus = helpers().setStatus || (() => {});
        const setBusy = helpers().setBusy || (() => {});
        const btn = reminderForm.querySelector('button[type="submit"]');

        const title = reminderForm.querySelector('[name="title"]').value.trim();
        const reminder_date = reminderForm.querySelector('[name="reminder_date"]').value;
        const reminder_time = reminderForm.querySelector('[name="reminder_time"]').value || null;
        const category = reminderForm.querySelector('[name="category"]').value;

        setStatus(reminderFeedback, '', false);
        setBusy(btn, true, 'Saving reminder...');
        const { error } = await sb.from('member_reminders').insert({
          user_id: currentUser.id,
          title,
          reminder_date,
          reminder_time,
          category,
        });
        setBusy(btn, false);

        if (error) {
          setStatus(reminderFeedback, error.message || 'Could not save reminder.', true);
        } else {
          reminderForm.reset();
          reminderForm.querySelector('[name="reminder_date"]').value = reminder_date || todayIso;
          setStatus(reminderFeedback, 'Reminder added to your calendar!', false);
          loadReminders();
        }
      });
    }

    // =========================================================================
    // 3. INTERACTIVE BIBLE QUIZ
    // =========================================================================
    function renderQuizQuestion() {
      const pack = QUIZ_BANK[activeQuizTopic];
      if (!pack || !quizQuestionEl || !quizOptionsEl) return;
      const item = pack.questions[quizIndex];
      quizAnswered = false;

      if (quizStage) quizStage.hidden = false;
      if (quizSummary) quizSummary.hidden = true;
      if (quizCounter) quizCounter.textContent = `Question ${quizIndex + 1} of ${pack.questions.length}`;
      if (quizScoreLive) quizScoreLive.textContent = `Score: ${quizScore}`;
      if (quizBar) quizBar.style.width = `${((quizIndex + 1) / pack.questions.length) * 100}%`;
      quizQuestionEl.textContent = item.q;
      if (quizExplanationEl) {
        quizExplanationEl.hidden = true;
        quizExplanationEl.textContent = '';
      }
      if (quizNextBtn) {
        quizNextBtn.hidden = true;
        quizNextBtn.textContent = quizIndex + 1 === pack.questions.length ? 'Finish Quiz →' : 'Next Question →';
      }

      quizOptionsEl.innerHTML = '';
      item.options.forEach((optText, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'quiz-option';
        btn.textContent = optText;
        btn.addEventListener('click', () => {
          if (quizAnswered) return;
          quizAnswered = true;
          const allBtns = Array.from(quizOptionsEl.querySelectorAll('.quiz-option'));
          allBtns.forEach((b, i) => {
            b.disabled = true;
            if (i === item.answer) b.classList.add('is-correct');
          });
          if (idx === item.answer) {
            quizScore += 1;
            if (quizScoreLive) quizScoreLive.textContent = `Score: ${quizScore}`;
          } else {
            btn.classList.add('is-wrong');
          }
          if (quizExplanationEl) {
            quizExplanationEl.textContent = item.verse;
            quizExplanationEl.hidden = false;
          }
          if (quizNextBtn) quizNextBtn.hidden = false;
        });
        quizOptionsEl.appendChild(btn);
      });
    }

    async function finishQuiz() {
      const pack = QUIZ_BANK[activeQuizTopic];
      if (!pack) return;
      const total = pack.questions.length;
      if (quizStage) quizStage.hidden = true;
      if (quizSummary) quizSummary.hidden = false;
      if (quizFinalScoreEl) quizFinalScoreEl.textContent = `${quizScore} / ${total}`;

      const pct = Math.round((quizScore / total) * 100);
      let msg = 'Keep meditating in the Word — every seed planted in Scripture bears fruit!';
      if (pct === 100) msg = 'Perfect score! "Your word I have hidden in my heart." (Psalm 119:11)';
      else if (pct >= 80) msg = 'Excellent knowledge of Scripture! Keep growing from seed to harvest.';
      else if (pct >= 60) msg = 'Great effort! Try another Bible topic to keep sharpening your spirit.';
      if (quizFinalMsgEl) quizFinalMsgEl.textContent = msg;

      if (sb && currentUser) {
        await sb.from('bible_quiz_attempts').insert({
          user_id: currentUser.id,
          quiz_topic: pack.title,
          score: quizScore,
          total_questions: total,
        });
        loadQuizHistory();
      }
    }

    function startQuiz(topicKey) {
      activeQuizTopic = topicKey;
      quizIndex = 0;
      quizScore = 0;
      quizTopicBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.quizTopic === topicKey));
      renderQuizQuestion();
    }

    quizTopicBtns.forEach((btn) => {
      btn.addEventListener('click', () => startQuiz(btn.dataset.quizTopic));
    });

    if (quizNextBtn) {
      quizNextBtn.addEventListener('click', () => {
        const pack = QUIZ_BANK[activeQuizTopic];
        if (!pack) return;
        if (quizIndex + 1 < pack.questions.length) {
          quizIndex += 1;
          renderQuizQuestion();
        } else {
          finishQuiz();
        }
      });
    }

    if (quizRestartBtn) {
      quizRestartBtn.addEventListener('click', () => startQuiz(activeQuizTopic));
    }

    async function loadQuizHistory() {
      if (!sb || !currentUser || !quizHistoryList) return;
      const { data } = await sb
        .from('bible_quiz_attempts')
        .select('*')
        .eq('user_id', currentUser.id)
        .order('completed_at', { ascending: false })
        .limit(10);

      quizHistory = Array.isArray(data) ? data : [];
      if (statQuiz) {
        if (quizHistory.length) {
          const best = quizHistory.reduce(
            (max, row) => Math.max(max, Math.round((row.score / row.total_questions) * 100)),
            0
          );
          statQuiz.textContent = `${best}%`;
        } else {
          statQuiz.textContent = '—';
        }
      }

      if (!quizHistory.length) {
        quizHistoryList.innerHTML = '<li class="passkey-empty">Complete a quiz to see your score history here.</li>';
        return;
      }

      quizHistoryList.innerHTML = '';
      quizHistory.forEach((row) => {
        const li = document.createElement('li');
        li.className = 'portal-list__item';
        const dt = row.completed_at ? new Date(row.completed_at).toLocaleDateString() : '';
        li.innerHTML = `
          <div>
            <div class="portal-list__title">${escapeHtml(row.quiz_topic)}</div>
            <div class="portal-list__meta">Completed ${escapeHtml(dt)}</div>
          </div>
          <strong class="quiz-score-pill">${row.score} / ${row.total_questions}</strong>
        `;
        quizHistoryList.appendChild(li);
      });
    }

    // =========================================================================
    // 4. PRIVATE MEMBER TITHES TRACKER
    // =========================================================================
    function renderTithes() {
      if (!tithesList || !titheTotalsEl) return;
      if (statTithes) statTithes.textContent = String(memberTithes.length);

      if (!memberTithes.length) {
        titheTotalsEl.innerHTML = '<span class="passkey-empty">No tithes recorded yet.</span>';
        tithesList.innerHTML = '<li class="passkey-empty">Use the form on the left to log your tithes privately.</li>';
        return;
      }

      const currentYear = String(new Date().getFullYear());
      const totalsByCurrency = {};
      memberTithes.forEach((t) => {
        if ((t.tithe_date || '').startsWith(currentYear)) {
          const cur = t.currency || 'NGN';
          totalsByCurrency[cur] = (totalsByCurrency[cur] || 0) + Number(t.amount || 0);
        }
      });

      const curEntries = Object.entries(totalsByCurrency);
      titheTotalsEl.innerHTML = curEntries.length
        ? curEntries
            .map(
              ([cur, sum]) =>
                `<div class="tithe-total-chip"><span>${currentYear} Total (${escapeHtml(cur)})</span><strong>${escapeHtml(formatCurrency(sum, cur))}</strong></div>`
            )
            .join('')
        : '<span class="passkey-empty">All logged entries are shown below.</span>';

      tithesList.innerHTML = '';
      memberTithes.forEach((t) => {
        const li = document.createElement('li');
        li.className = 'portal-list__item';
        li.innerHTML = `
          <div>
            <div class="portal-list__title">${escapeHtml(formatCurrency(t.amount, t.currency))} &mdash; ${escapeHtml(t.payment_method || 'Tithe')}</div>
            <div class="portal-list__meta">${escapeHtml(formatDisplayDate(t.tithe_date))}${t.reference ? ` &bull; ${escapeHtml(t.reference)}` : ''}</div>
          </div>
          <button type="button" class="animated-link passkey-item__remove" data-del-tithe>Remove</button>
        `;
        li.querySelector('[data-del-tithe]').addEventListener('click', async () => {
          await sb.from('member_tithes').delete().eq('id', t.id);
          loadTithes();
        });
        tithesList.appendChild(li);
      });
    }

    async function loadTithes() {
      if (!sb || !currentUser) return;
      const { data } = await sb
        .from('member_tithes')
        .select('*')
        .eq('user_id', currentUser.id)
        .order('tithe_date', { ascending: false });
      memberTithes = Array.isArray(data) ? data : [];
      renderTithes();
    }

    if (titheForm) {
      titheForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!sb || !currentUser) return;
        const setStatus = helpers().setStatus || (() => {});
        const setBusy = helpers().setBusy || (() => {});
        const btn = titheForm.querySelector('button[type="submit"]');

        const amount = Number(titheForm.querySelector('[name="amount"]').value);
        const currency = titheForm.querySelector('[name="currency"]').value;
        const tithe_date = titheForm.querySelector('[name="tithe_date"]').value;
        const payment_method = titheForm.querySelector('[name="payment_method"]').value;
        const reference = titheForm.querySelector('[name="reference"]').value.trim() || null;

        if (!amount || amount <= 0) {
          setStatus(titheFeedback, 'Please enter a valid tithe amount.', true);
          return;
        }

        const monthLabel = tithe_date
          ? new Date(`${tithe_date}T00:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
          : '';

        setStatus(titheFeedback, '', false);
        setBusy(btn, true, 'Saving tithe...');
        const { error } = await sb.from('member_tithes').insert({
          user_id: currentUser.id,
          amount,
          currency,
          tithe_date,
          month_label: monthLabel,
          payment_method,
          reference,
        });
        setBusy(btn, false);

        if (error) {
          setStatus(titheFeedback, error.message || 'Could not save tithe record.', true);
        } else {
          titheForm.reset();
          titheForm.querySelector('[name="tithe_date"]').value = todayIso;
          setStatus(titheFeedback, 'Tithe entry saved privately to your record.', false);
          loadTithes();
        }
      });
    }

    // =========================================================================
    // 5. ANONYMOUS & NAMED PRAYER REQUESTS
    // =========================================================================
    if (prayerAnonToggle && prayerAnonNote) {
      prayerAnonToggle.addEventListener('change', () => {
        prayerAnonNote.textContent = prayerAnonToggle.checked
          ? 'Truly anonymous: your name and user ID are never attached to this request.'
          : 'Named request: your name will be attached so pastors can follow up with you personally.';
      });
    }

    async function loadNamedPrayers() {
      if (!sb || !currentUser || !prayerHistoryList) return;
      const { data } = await sb
        .from('prayer_requests')
        .select('*')
        .eq('user_id', currentUser.id)
        .eq('is_anonymous', false)
        .order('created_at', { ascending: false })
        .limit(10);

      const items = Array.isArray(data) ? data : [];
      if (!items.length) {
        prayerHistoryList.innerHTML = '<li class="passkey-empty">Named requests you choose to share will appear here. Anonymous requests remain completely unlinked.</li>';
        return;
      }

      prayerHistoryList.innerHTML = '';
      items.forEach((p) => {
        const li = document.createElement('li');
        li.className = 'portal-list__item portal-list__item--stack';
        const dt = p.created_at ? new Date(p.created_at).toLocaleDateString() : '';
        li.innerHTML = `
          <div class="portal-list__meta">${escapeHtml(p.category)} &bull; ${escapeHtml(dt)}</div>
          <div class="portal-list__title">${escapeHtml(p.request_text)}</div>
        `;
        prayerHistoryList.appendChild(li);
      });
    }

    if (prayerForm) {
      prayerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!sb || !currentUser) return;
        const setStatus = helpers().setStatus || (() => {});
        const setBusy = helpers().setBusy || (() => {});
        const btn = prayerForm.querySelector('button[type="submit"]');

        const isAnonymous = Boolean(prayerAnonToggle?.checked);
        const category = prayerForm.querySelector('[name="category"]').value;
        const request_text = prayerForm.querySelector('[name="request_text"]').value.trim();
        if (!request_text) return;

        const payload = {
          user_id: isAnonymous ? null : currentUser.id,
          is_anonymous: isAnonymous,
          requester_name: isAnonymous ? 'Anonymous' : currentProfile?.full_name || helpers().getDisplayName(currentUser),
          category,
          request_text,
        };

        setStatus(prayerFeedback, '', false);
        setBusy(btn, true, 'Sending prayer request...');
        const { error } = await sb.from('prayer_requests').insert(payload);
        setBusy(btn, false);

        if (error) {
          setStatus(prayerFeedback, error.message || 'Could not submit prayer request.', true);
        } else {
          prayerForm.reset();
          if (prayerAnonToggle) prayerAnonToggle.checked = true;
          setStatus(
            prayerFeedback,
            isAnonymous
              ? 'Your anonymous prayer request has been received. Our prayer team is standing in faith with you.'
              : 'Your prayer request has been received by the ministry team.',
            false
          );
          if (!isAnonymous) loadNamedPrayers();
        }
      });
    }

    // Initialize quiz view immediately so it is ready on click
    startQuiz('seed_harvest');

    function syncAuthenticatedUser(user, client) {
      currentUser = user || null;
      sb = client || (helpers().getClient ? helpers().getClient() : null);

      if (currentUser && sb) {
        loadProfile();
        loadChurchEvents();
        loadReminders();
        loadQuizHistory();
        loadTithes();
        loadNamedPrayers();
      }
    }

    // Sync whenever Supabase Auth state changes
    window.addEventListener('apo:auth-changed', (ev) => {
      syncAuthenticatedUser(ev.detail?.user, ev.detail?.supabase);
    });

    // Fallback in case auth initialized before portal listener registered
    if (window.__apoCurrentUser) {
      syncAuthenticatedUser(window.__apoCurrentUser, helpers().getClient ? helpers().getClient() : null);
    }
  }

  document.addEventListener('DOMContentLoaded', initMemberPortal);
})();
