document.addEventListener('DOMContentLoaded', () => {
    const TARGET_EMAIL = 'contact@tarikelmlih.com';

    /* =========================================================================
       1. NAVIGATION, DROPDOWN & SCROLL EVENTS
    ========================================================================= */
    const navbar = document.getElementById('navbar');
    const navToggle = document.getElementById('navToggle');
    const navMenu = document.getElementById('navMenu');
    const navLinks = document.querySelectorAll('.nav-menu a');
    const dropdownButtons = document.querySelectorAll('.nav-dropdown-btn');
    const backToTop = document.getElementById('backToTop');
    const heroBg = document.querySelector('.hero-bg img');

    if (navToggle && navMenu) {
        navToggle.addEventListener('click', () => {
            const expanded = navToggle.classList.toggle('active');
            navMenu.classList.toggle('active');
            navToggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
        });
    }

    dropdownButtons.forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const parent = btn.closest('.nav-item');
            if (!parent) return;
            const isOpen = parent.classList.toggle('open');
            btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });
    });

    navLinks.forEach((link) => {
        link.addEventListener('click', () => {
            if (navToggle) {
                navToggle.classList.remove('active');
                navToggle.setAttribute('aria-expanded', 'false');
            }
            if (navMenu) navMenu.classList.remove('active');
        });
    });

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.has-dropdown')) {
            document.querySelectorAll('.has-dropdown.open').forEach((item) => {
                item.classList.remove('open');
                const btn = item.querySelector('.nav-dropdown-btn');
                if (btn) btn.setAttribute('aria-expanded', 'false');
            });
        }
    });

    // Smooth scroll for same-page hash anchors
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
        anchor.addEventListener('click', function (e) {
            const href = this.getAttribute('href');
            if (href && href.length > 1) {
                const target = document.querySelector(href);
                if (target) {
                    e.preventDefault();
                    const top = target.getBoundingClientRect().top + window.scrollY - 82;
                    window.scrollTo({ top, behavior: 'smooth' });
                }
            }
        });
    });

    const handleScroll = () => {
        const scrollY = window.scrollY;
        if (navbar) {
            if (scrollY > 50) {
                navbar.classList.add('scrolled');
                navbar.classList.remove('transparent');
            } else {
                navbar.classList.remove('scrolled');
                navbar.classList.add('transparent');
            }
        }

        if (backToTop) {
            if (scrollY > 480) {
                backToTop.classList.add('visible');
            } else {
                backToTop.classList.remove('visible');
            }
        }

        if (heroBg && scrollY < window.innerHeight) {
            window.requestAnimationFrame(() => {
                heroBg.style.transform = `scale(1.06) translateY(${scrollY * 0.12}px)`;
            });
        }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    if (backToTop) {
        backToTop.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    /* =========================================================================
       2. FAQ ACCORDION (Multi-pages & /faq)
    ========================================================================= */
    const faqQuestions = document.querySelectorAll('.faq-question');
    faqQuestions.forEach((btn) => {
        btn.addEventListener('click', () => {
            const item = btn.closest('.faq-item');
            if (!item) return;
            const willOpen = !item.classList.contains('open');
            item.classList.toggle('open', willOpen);
            btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        });
    });

    /* =========================================================================
       3. NOTIFICATIONS TOAST
    ========================================================================= */
    const showToast = (message, type = 'success') => {
        const toast = document.createElement('div');
        toast.className = `toast-notification toast-${type}`;

        let icon = 'check-circle';
        if (type === 'warning') icon = 'exclamation-triangle';
        if (type === 'error') icon = 'times-circle';

        toast.innerHTML = `<i class="fas fa-${icon}"></i><span></span>`;
        toast.querySelector('span').textContent = message;
        document.body.appendChild(toast);

        setTimeout(() => toast.classList.add('visible'), 10);
        setTimeout(() => {
            toast.classList.remove('visible');
            setTimeout(() => {
                if (toast.parentElement) toast.remove();
            }, 300);
        }, 3500);
    };
    window.showToast = showToast;

    /* =========================================================================
       4. ENVOI RÉEL DES FORMULAIRES (Vercel API -> FormSubmit -> Fallback mailto)
    ========================================================================= */
    const buildMailtoHref = (subject, lines) => {
        const body = lines.filter(Boolean).join('\n');
        return `mailto:${TARGET_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    };

    const submitLead = async (payload) => {
        try {
            const apiResp = await fetch('/api/contact', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (apiResp.ok) {
                return { ok: true, via: 'api' };
            }

            // If Vercel env var is not configured yet (501), try FormSubmit AJAX directly
            if (apiResp.status === 501) {
                const fsResp = await fetch(`https://formsubmit.co/ajax/${TARGET_EMAIL}`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json'
                    },
                    body: JSON.stringify({
                        _subject:
                            payload.type === 'booking'
                                ? `[Réservation] ${payload.service} — ${payload.name}`
                                : `[Contact] ${payload.subject || 'Nouveau message'} — ${payload.name}`,
                        Nom: payload.name,
                        Email: payload.email,
                        Telephone: payload.phone || '—',
                        Organisation: payload.organization || '—',
                        Accompagnement: payload.service || '—',
                        Date: payload.date || '—',
                        Heure: payload.time || '—',
                        Message: payload.message || '—'
                    })
                });
                const fsData = await fsResp.json().catch(() => ({}));
                if (fsResp.ok && (fsData.success === 'true' || fsData.success === true)) {
                    return { ok: true, via: 'formsubmit' };
                }
                return { ok: false, needsActivation: true, reason: fsData.message || '' };
            }

            const errData = await apiResp.json().catch(() => ({}));
            return { ok: false, reason: errData.error || 'Erreur lors de la transmission.' };
        } catch (err) {
            return { ok: false, reason: 'Connexion impossible au serveur.' };
        }
    };

    const renderFallbackBox = (container, subject, lines) => {
        const existing = container.querySelector('.form-fallback-box');
        if (existing) existing.remove();

        const box = document.createElement('div');
        box.className = 'form-fallback-box';
        const mailtoHref = buildMailtoHref(subject, lines);
        const waText = encodeURIComponent(`${subject}\n\n${lines.filter(Boolean).join('\n')}`);
        box.innerHTML = `
            <p><strong>Transmission directe requise :</strong> l'envoi automatique nécessite la finalisation de la configuration email sur le serveur. Envoyez votre demande en un clic ci-dessous :</p>
            <div class="form-fallback-actions">
                <a class="btn btn-navy" href="${mailtoHref}"><i class="fas fa-envelope"></i> Envoyer par email (${TARGET_EMAIL})</a>
                <a class="btn btn-primary" href="https://wa.me/212675000992?text=${waText}" target="_blank" rel="noopener noreferrer"><i class="fab fa-whatsapp"></i> Envoyer via WhatsApp</a>
            </div>
        `;
        container.appendChild(box);
    };

    /* =========================================================================
       5. SYSTÈME DE RÉSERVATION (Wizard en 3 étapes)
    ========================================================================= */
    const bookingData = { service: '', date: '', time: '' };

    const steps = [
        document.getElementById('bookingStep1'),
        document.getElementById('bookingStep2'),
        document.getElementById('bookingStep3')
    ];
    const indicators = document.querySelectorAll('.step-indicator');
    const lines = document.querySelectorAll('.step-line');
    const serviceOptions = document.querySelectorAll('.booking-option');

    const selectServiceOption = (serviceName) => {
        if (!serviceName) return;
        serviceOptions.forEach((opt) => {
            const val = opt.getAttribute('data-service') || '';
            if (val.toLowerCase() === serviceName.toLowerCase()) {
                serviceOptions.forEach((o) => o.classList.remove('selected'));
                opt.classList.add('selected');
                bookingData.service = val;
            }
        });
    };

    // Pre-select service from URL query ?service=...
    const urlParams = new URLSearchParams(window.location.search);
    const preselectedService = urlParams.get('service');
    if (preselectedService) {
        selectServiceOption(preselectedService);
    }

    serviceOptions.forEach((option) => {
        option.addEventListener('click', () => {
            serviceOptions.forEach((opt) => opt.classList.remove('selected'));
            option.classList.add('selected');
            bookingData.service = option.getAttribute('data-service') || '';
        });
    });

    const calendarGrid = document.getElementById('calendarGrid');
    const calendarMonth = document.getElementById('calendarMonth');
    let currentDate = new Date();

    const renderCalendar = () => {
        if (!calendarGrid || !calendarMonth) return;

        calendarGrid.innerHTML = '';
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);

        const monthNames = [
            'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
            'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
        ];
        calendarMonth.textContent = `${monthNames[month]} ${year}`;

        let startDay = firstDay.getDay() - 1;
        if (startDay < 0) startDay = 6;

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        for (let i = 0; i < startDay; i++) {
            const empty = document.createElement('div');
            empty.className = 'calendar-day disabled empty';
            calendarGrid.appendChild(empty);
        }

        for (let i = 1; i <= lastDay.getDate(); i++) {
            const dayDate = new Date(year, month, i);
            const dayDiv = document.createElement('div');
            dayDiv.className = 'calendar-day';
            dayDiv.textContent = i;

            if (dayDate < today || dayDate.getDay() === 0) {
                dayDiv.classList.add('disabled');
            } else {
                dayDiv.addEventListener('click', () => {
                    document.querySelectorAll('.calendar-day').forEach((d) => d.classList.remove('selected'));
                    dayDiv.classList.add('selected');
                    bookingData.date = `${i.toString().padStart(2, '0')}/${(month + 1).toString().padStart(2, '0')}/${year}`;
                });
            }

            if (dayDate.getTime() === today.getTime()) {
                dayDiv.classList.add('today');
            }

            calendarGrid.appendChild(dayDiv);
        }
    };

    const calPrev = document.querySelector('.calendar-prev');
    const calNext = document.querySelector('.calendar-next');
    if (calPrev) {
        calPrev.addEventListener('click', () => {
            currentDate.setMonth(currentDate.getMonth() - 1);
            renderCalendar();
        });
    }
    if (calNext) {
        calNext.addEventListener('click', () => {
            currentDate.setMonth(currentDate.getMonth() + 1);
            renderCalendar();
        });
    }
    renderCalendar();

    const timeSlots = document.querySelectorAll('.time-slot');
    timeSlots.forEach((slot) => {
        slot.addEventListener('click', () => {
            timeSlots.forEach((s) => s.classList.remove('selected'));
            slot.classList.add('selected');
            bookingData.time = slot.getAttribute('data-time') || '';
        });
    });

    const updateWizardUI = (stepIndex) => {
        steps.forEach((step, i) => {
            if (step) {
                step.style.display = i + 1 === stepIndex ? 'block' : 'none';
            }
        });

        indicators.forEach((indicator, i) => {
            const stepNum = i + 1;
            const circle = indicator.querySelector('.step-circle');
            indicator.classList.remove('active', 'completed');

            if (stepNum < stepIndex) {
                indicator.classList.add('completed');
                if (circle) circle.innerHTML = "<i class='fas fa-check'></i>";
            } else if (stepNum === stepIndex) {
                indicator.classList.add('active');
                if (circle) circle.textContent = stepNum;
            } else if (circle) {
                circle.textContent = stepNum;
            }
        });

        lines.forEach((line, i) => {
            if (i < stepIndex - 1) {
                line.classList.add('completed');
            } else {
                line.classList.remove('completed');
            }
        });
    };

    document.querySelectorAll('.btn-next').forEach((btn) => {
        btn.addEventListener('click', () => {
            const nextStep = parseInt(btn.getAttribute('data-next') || '1', 10);

            if (nextStep === 2 && !bookingData.service) {
                showToast('Veuillez sélectionner un type d’accompagnement.', 'error');
                return;
            }

            if (nextStep === 3) {
                if (!bookingData.date || !bookingData.time) {
                    showToast('Veuillez sélectionner une date et un créneau horaire.', 'error');
                    return;
                }
                const summaryService = document.getElementById('summaryService');
                const summaryDate = document.getElementById('summaryDate');
                const summaryTime = document.getElementById('summaryTime');
                if (summaryService) summaryService.textContent = bookingData.service;
                if (summaryDate) summaryDate.textContent = bookingData.date;
                if (summaryTime) summaryTime.textContent = bookingData.time;
            }

            updateWizardUI(nextStep);
        });
    });

    document.querySelectorAll('.btn-prev').forEach((btn) => {
        btn.addEventListener('click', () => {
            const prevStep = parseInt(btn.getAttribute('data-prev') || '1', 10);
            updateWizardUI(prevStep);
        });
    });

    const bookingSubmit = document.getElementById('bookingSubmit');
    const bookingConfirmForm = document.getElementById('bookingConfirmForm');
    const bookingModal = document.getElementById('bookingModal');
    const modalClose = document.getElementById('modalClose');

    if (bookingSubmit && bookingConfirmForm) {
        bookingSubmit.addEventListener('click', async (e) => {
            e.preventDefault();

            const name = document.getElementById('bookingName')?.value.trim() || '';
            const email = document.getElementById('bookingEmail')?.value.trim() || '';
            const phone = document.getElementById('bookingPhone')?.value.trim() || '';
            const organization = document.getElementById('bookingOrg')?.value.trim() || '';
            const message = document.getElementById('bookingMessage')?.value.trim() || '';

            if (!name || !email || !phone) {
                showToast('Veuillez remplir tous les champs obligatoires.', 'error');
                return;
            }

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                showToast('Veuillez entrer une adresse email valide.', 'warning');
                return;
            }

            const originalHtml = bookingSubmit.innerHTML;
            bookingSubmit.disabled = true;
            bookingSubmit.innerHTML = '<i class="fas fa-spinner fa-spin"></i><span>Envoi en cours...</span>';

            const payload = {
                type: 'booking',
                service: bookingData.service,
                date: bookingData.date,
                time: bookingData.time,
                name,
                email,
                phone,
                organization,
                message
            };

            const result = await submitLead(payload);
            bookingSubmit.disabled = false;
            bookingSubmit.innerHTML = originalHtml;

            if (result.ok) {
                const existingBox = bookingConfirmForm.querySelector('.form-fallback-box');
                if (existingBox) existingBox.remove();
                if (bookingModal) bookingModal.classList.add('active');
            } else {
                showToast('Action complémentaire requise pour finaliser l’envoi.', 'warning');
                renderFallbackBox(
                    bookingConfirmForm,
                    `Demande de réservation : ${bookingData.service} (${bookingData.date} à ${bookingData.time})`,
                    [
                        `Service : ${bookingData.service}`,
                        `Date souhaitée : ${bookingData.date}`,
                        `Heure : ${bookingData.time}`,
                        `Nom : ${name}`,
                        `Email : ${email}`,
                        `Téléphone : ${phone}`,
                        organization ? `Organisation : ${organization}` : '',
                        message ? `Message : ${message}` : ''
                    ]
                );
            }
        });
    }

    if (modalClose && bookingModal) {
        modalClose.addEventListener('click', () => {
            bookingModal.classList.remove('active');
            updateWizardUI(1);
            bookingData.service = '';
            bookingData.date = '';
            bookingData.time = '';
            serviceOptions.forEach((opt) => opt.classList.remove('selected'));
            document.querySelectorAll('.calendar-day').forEach((d) => d.classList.remove('selected'));
            timeSlots.forEach((s) => s.classList.remove('selected'));
            if (bookingConfirmForm) bookingConfirmForm.reset();
        });

        window.addEventListener('click', (e) => {
            if (e.target === bookingModal) {
                modalClose.click();
            }
        });
    }

    /* =========================================================================
       6. FORMULAIRE DE CONTACT
    ========================================================================= */
    const contactForm = document.getElementById('contactForm');
    const contactSuccess = document.getElementById('contactSuccess');
    const contactResetBtn = document.getElementById('contactResetBtn');

    if (contactForm && contactSuccess) {
        contactForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const name = document.getElementById('contactName')?.value.trim() || '';
            const email = document.getElementById('contactEmail')?.value.trim() || '';
            const subject = document.getElementById('contactSubject')?.value.trim() || '';
            const message = document.getElementById('contactMessage')?.value.trim() || '';

            if (!name || !email || !message) {
                showToast('Veuillez remplir tous les champs obligatoires.', 'error');
                return;
            }

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                showToast('Adresse email invalide.', 'warning');
                return;
            }

            const submitBtn = contactForm.querySelector('button[type="submit"]');
            const originalHtml = submitBtn ? submitBtn.innerHTML : '';
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i><span>Envoi en cours...</span>';
            }

            const result = await submitLead({
                type: 'contact',
                name,
                email,
                subject,
                message
            });

            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalHtml;
            }

            if (result.ok) {
                const existingBox = contactForm.querySelector('.form-fallback-box');
                if (existingBox) existingBox.remove();
                contactForm.style.display = 'none';
                contactSuccess.style.display = 'block';
                showToast('Message envoyé avec succès !', 'success');
            } else {
                showToast('Finalisez l’envoi via email ou WhatsApp ci-dessous.', 'warning');
                renderFallbackBox(
                    contactForm,
                    subject || `Demande de contact — ${name}`,
                    [
                        `Nom : ${name}`,
                        `Email : ${email}`,
                        subject ? `Sujet : ${subject}` : '',
                        `Message :\n${message}`
                    ]
                );
            }
        });
    }

    if (contactResetBtn && contactForm && contactSuccess) {
        contactResetBtn.addEventListener('click', () => {
            contactForm.reset();
            contactSuccess.style.display = 'none';
            contactForm.style.display = 'block';
        });
    }

    /* =========================================================================
       7. FOCUS INPUTS
    ========================================================================= */
    document.querySelectorAll('input, textarea, select').forEach((input) => {
        input.addEventListener('focus', () => {
            const formGroup = input.closest('.form-group');
            if (formGroup) formGroup.classList.add('focused');
        });
        input.addEventListener('blur', () => {
            const formGroup = input.closest('.form-group');
            if (formGroup && input.value.trim() === '') {
                formGroup.classList.remove('focused');
            }
        });
    });
});
