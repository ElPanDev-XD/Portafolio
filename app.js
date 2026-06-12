/* ==========================================================================
   Celestia — Motor de Partículas & Portafolio Estelar Integrado
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // --- Configuración y Estado del Canvas Estelar ---
    const canvas = document.getElementById('starfield');
    const ctx = canvas.getContext('2d');

    const config = {
        starCount: 10,          // Densidad estelar por defecto
        proximityRadius: 70,   // Radio de acción del mouse (px)
        maxExpansion: 2.1,      // Expansión máxima (multiplicador)
        driftSpeed: 0.2,         // Velocidad de deriva (px/s)
        glowIntensity: 6,       // Intensidad del desenfoque de sombra (px)
        behaviorMode: 'expand'  // Modos: 'expand', 'repel', 'attract'
    };

    const defaults = { ...config };

    const cursor = {
        x: null,
        y: null,
        isActive: false,
        lastX: 0,
        lastY: 0,
        velocity: 0
    };

    let stars = [];
    let animationFrameId = null;
    let lastTime = 0;
    let fpsInterval = 0;
    let fpsCount = 0;
    let currentFps = 60;

    // --- Elementos del DOM ---
    const ui = {
        sliderStarCount: document.getElementById('star-count'),
        sliderProximityRadius: document.getElementById('proximity-radius'),
        sliderMaxExpansion: document.getElementById('max-expansion'),
        sliderDriftSpeed: document.getElementById('drift-speed'),
        sliderGlowIntensity: document.getElementById('glow-intensity'),

        valStarCount: document.getElementById('val-star-count'),
        valProximityRadius: document.getElementById('val-proximity-radius'),
        valMaxExpansion: document.getElementById('val-max-expansion'),
        valDriftSpeed: document.getElementById('val-drift-speed'),
        valGlowIntensity: document.getElementById('val-glow-intensity'),

        hudCoords: document.getElementById('hud-coords'),
        hudStars: document.getElementById('hud-stars'),
        hudFps: document.getElementById('hud-fps'),
        hudGravity: document.getElementById('hud-gravity'),

        btnReset: document.getElementById('btn-reset'),
        behaviorButtons: document.querySelectorAll('.behavior-btn'),
        navLinks: document.querySelectorAll('.nav-links a'),

        // Elementos Dinámicos del Portafolio
        profileAvatar: document.getElementById('profile-avatar'),
        profileLocationText: document.getElementById('profile-location-text'),
        heroTitle: document.getElementById('hero-title'),
        heroAbout: document.getElementById('hero-about'),
        languagesContainer: document.getElementById('languages-container'),
        projectsContainer: document.getElementById('projects-container'),
        contactContainer: document.getElementById('contact-container'),
        footerName: document.getElementById('footer-name')
    };

    // --- Inicialización del Lienzo (Canvas) ---
    function resizeCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        initStars();
    }

    window.addEventListener('resize', resizeCanvas);
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    // --- Clase Estrella (Particle System) ---
    class Star {
        constructor() {
            this.reset(true);
        }

        reset(isInitial = false) {
            this.x = Math.random() * canvas.width;
            this.y = Math.random() * canvas.height;
            this.baseX = this.x;
            this.baseY = this.y;

            // Tamaño base inicial (variado pero pequeño, de 0.8px a 2.5px)
            this.baseSize = 0.8 + Math.random() * 1.7;
            this.currentSize = isInitial ? this.baseSize : 0;
            this.targetSize = this.baseSize;

            // Brillo e intensidad lumínica aleatoria
            this.opacity = 0.4 + Math.random() * 0.5;

            // Deriva / Velocidad de movimiento aleatorio lento
            const angle = Math.random() * Math.PI * 2;
            const speed = 0.1 + Math.random() * 0.4;
            this.vx = Math.cos(angle) * speed;
            this.vy = Math.sin(angle) * speed;

            // Para simulación física de desplazamiento
            this.physicsX = this.x;
            this.physicsY = this.y;
        }

        update(deltaTime) {
            // 1. Aplicar movimiento cósmico continuo (Deriva)
            const speedFactor = config.driftSpeed * deltaTime * 0.06;
            this.baseX += this.vx * speedFactor;
            this.baseY += this.vy * speedFactor;

            // Envoltura de pantalla para la deriva
            if (this.baseX < 0) this.baseX = canvas.width;
            if (this.baseX > canvas.width) this.baseX = 0;
            if (this.baseY < 0) this.baseY = canvas.height;
            if (this.baseY > canvas.height) this.baseY = 0;

            let targetX = this.baseX;
            let targetY = this.baseY;
            this.targetSize = this.baseSize;

            // 2. Interacciones del Cursor si está activo
            if (cursor.isActive && cursor.x !== null && cursor.y !== null) {
                const dx = cursor.x - this.physicsX;
                const dy = cursor.y - this.physicsY;
                const distance = Math.hypot(dx, dy);

                if (distance < config.proximityRadius) {
                    const force = (config.proximityRadius - distance) / config.proximityRadius;
                    const smoothForce = force * force; // Atenuación cuadrática

                    if (config.behaviorMode === 'expand') {
                        this.targetSize = this.baseSize + (this.baseSize * (config.maxExpansion - 1) * smoothForce);
                    } else if (config.behaviorMode === 'repel') {
                        const repelStrength = 40 * smoothForce;
                        targetX = this.baseX - (dx / distance) * repelStrength;
                        targetY = this.baseY - (dy / distance) * repelStrength;
                    } else if (config.behaviorMode === 'attract') {
                        const attractStrength = 50 * smoothForce;
                        targetX = this.baseX + (dx / distance) * attractStrength;
                        targetY = this.baseY + (dy / distance) * attractStrength;
                    }
                }
            }

            // 3. Interpolación Lineal (LERP) para suavizar animaciones
            this.currentSize += (this.targetSize - this.currentSize) * 0.12;
            this.physicsX += (targetX - this.physicsX) * 0.12;
            this.physicsY += (targetY - this.physicsY) * 0.12;

            // Control de envoltura para posiciones modificadas por física
            if (this.physicsX < -50) this.physicsX = canvas.width + 50;
            if (this.physicsX > canvas.width + 50) this.physicsX = -50;
            if (this.physicsY < -50) this.physicsY = canvas.height + 50;
            if (this.physicsY > canvas.height + 50) this.physicsY = -50;
        }

        draw() {
            ctx.beginPath();
            ctx.arc(this.physicsX, this.physicsY, this.currentSize, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${this.opacity})`;

            if (this.currentSize > this.baseSize * 1.05 && config.glowIntensity > 0) {
                ctx.save();
                ctx.shadowBlur = config.glowIntensity * ((this.currentSize - this.baseSize) / (this.baseSize * (config.maxExpansion - 1) || 1));
                ctx.shadowColor = '#ffffff';
                ctx.fill();
                ctx.restore();
            } else {
                ctx.fill();
            }
        }
    }

    // --- Instanciar Estrellas ---
    function initStars() {
        stars = [];
        for (let i = 0; i < config.starCount; i++) {
            stars.push(new Star());
        }
        if (ui.hudStars) ui.hudStars.textContent = config.starCount;
    }

    // --- Bucle de Animación Principal (Rendering Loop) ---
    function animate(currentTime) {
        if (!lastTime) lastTime = currentTime;
        const deltaTime = currentTime - lastTime;
        lastTime = currentTime;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        for (let i = 0; i < stars.length; i++) {
            stars[i].update(deltaTime);
            stars[i].draw();
        }

        // Calcular FPS
        fpsCount++;
        fpsInterval += deltaTime;
        if (fpsInterval >= 1000) {
            currentFps = Math.round((fpsCount * 1000) / fpsInterval);
            if (ui.hudFps) ui.hudFps.textContent = `${currentFps} FPS`;
            fpsCount = 0;
            fpsInterval = 0;
        }

        updateTelemetryHud();
        animationFrameId = requestAnimationFrame(animate);
    }

    // --- Telemetría y Estadísticas del HUD ---
    function updateTelemetryHud() {
        if (!ui.hudCoords || !ui.hudGravity) return;

        if (cursor.isActive && cursor.x !== null) {
            ui.hudCoords.textContent = `${Math.round(cursor.x)}, ${Math.round(cursor.y)}`;
            
            const dx = cursor.x - cursor.lastX;
            const dy = cursor.y - cursor.lastY;
            const distance = Math.hypot(dx, dy);
            
            cursor.velocity = cursor.velocity * 0.95 + distance * 0.05;
            cursor.lastX = cursor.x;
            cursor.lastY = cursor.y;

            const gravityValue = Math.min((cursor.velocity / 15), 4.5).toFixed(1);
            ui.hudGravity.textContent = `${gravityValue} G`;
        } else {
            ui.hudCoords.textContent = 'Fuera';
            cursor.velocity = cursor.velocity * 0.9;
            const gravityValue = Math.min((cursor.velocity / 15), 4.5).toFixed(1);
            ui.hudGravity.textContent = `${gravityValue} G`;
        }
    }

    // --- Manejo de Eventos del Cursor ---
    function handleCursorMove(clientX, clientY) {
        cursor.x = clientX;
        cursor.y = clientY;
        cursor.isActive = true;
    }

    function handleCursorLeave() {
        cursor.isActive = false;
        cursor.x = null;
        cursor.y = null;
    }

    window.addEventListener('mousemove', (e) => {
        handleCursorMove(e.clientX, e.clientY);
    });

    document.addEventListener('mouseleave', () => {
        handleCursorLeave();
    });

    document.addEventListener('mouseenter', (e) => {
        handleCursorMove(e.clientX, e.clientY);
    });

    window.addEventListener('touchmove', (e) => {
        if (e.touches.length > 0) {
            handleCursorMove(e.touches[0].clientX, e.touches[0].clientY);
        }
    }, { passive: true });

    window.addEventListener('touchstart', (e) => {
        if (e.touches.length > 0) {
            handleCursorMove(e.touches[0].clientX, e.touches[0].clientY);
        }
    }, { passive: true });

    window.addEventListener('touchend', () => {
        handleCursorLeave();
    });

    // --- Sincronización de Controles del Módulo de Afinación ---
    function syncUiWithConfig() {
        if (!ui.sliderStarCount) return;

        ui.sliderStarCount.value = config.starCount;
        ui.valStarCount.textContent = config.starCount;

        ui.sliderProximityRadius.value = config.proximityRadius;
        ui.valProximityRadius.textContent = `${config.proximityRadius}px`;

        ui.sliderMaxExpansion.value = config.maxExpansion;
        ui.valMaxExpansion.textContent = `${config.maxExpansion.toFixed(1)}x`;

        ui.sliderDriftSpeed.value = config.driftSpeed;
        ui.valDriftSpeed.textContent = config.driftSpeed.toFixed(1);

        ui.sliderGlowIntensity.value = config.glowIntensity;
        ui.valGlowIntensity.textContent = `${config.glowIntensity}px`;

        ui.behaviorButtons.forEach(btn => {
            if (btn.getAttribute('data-mode') === config.behaviorMode) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }

    if (ui.sliderStarCount) {
        ui.sliderStarCount.addEventListener('input', (e) => {
            const value = parseInt(e.target.value);
            config.starCount = value;
            ui.valStarCount.textContent = value;
            initStars();
        });

        ui.sliderProximityRadius.addEventListener('input', (e) => {
            const value = parseInt(e.target.value);
            config.proximityRadius = value;
            ui.valProximityRadius.textContent = `${value}px`;
        });

        ui.sliderMaxExpansion.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            config.maxExpansion = value;
            ui.valMaxExpansion.textContent = `${value.toFixed(1)}x`;
        });

        ui.sliderDriftSpeed.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            config.driftSpeed = value;
            ui.valDriftSpeed.textContent = value.toFixed(1);
        });

        ui.sliderGlowIntensity.addEventListener('input', (e) => {
            const value = parseInt(e.target.value);
            config.glowIntensity = value;
            ui.valGlowIntensity.textContent = `${value}px`;
        });

        ui.behaviorButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                ui.behaviorButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                config.behaviorMode = btn.getAttribute('data-mode');
            });
        });

        ui.btnReset.addEventListener('click', () => {
            Object.assign(config, defaults);
            syncUiWithConfig();
            initStars();
        });
    }

    // --- Navegación Interactiva ---
    const sections = document.querySelectorAll('section');
    window.addEventListener('scroll', () => {
        let currentSectionId = 'inicio';
        
        sections.forEach(section => {
            const sectionTop = section.offsetTop;
            const sectionHeight = section.clientHeight;
            if (window.scrollY >= sectionTop - 160) {
                currentSectionId = section.getAttribute('id');
            }
        });

        ui.navLinks.forEach(link => {
            if (link.getAttribute('href') === `#${currentSectionId}`) {
                link.classList.add('active');
            } else {
                link.classList.remove('active');
            }
        });
    });

    // --- MAPEO DE ICONOS TECNOLÓGICOS (SVGs Elegantes) ---
    function getTechIcon(iconName) {
        const iconLower = iconName.toLowerCase();
        
        const svgIcons = {
            js: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M16 15c0 1-1 2-2.5 2S11 16 11 15v-1h2v1c0 .3.5.5.8.5s.7-.2.7-.5v-4h2v4zM10 11H8v1h2v3c0 1-1 2-2.5 2S5 16 5 15v-1h2v1c0 .3.5.5.8.5s.7-.2.7-.5v-4h2v2z"/>
                 </svg>`,
            ts: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M18 10h-6v2h2v5h2v-5h2zM10 11H8v1h2v3c0 1-1 2-2.5 2S5 16 5 15v-1h2v1c0 .3.5.5.8.5s.7-.2.7-.5v-4h2v2z"/>
                 </svg>`,
            react: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                        <ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(30 12 12)"/>
                        <ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(90 12 12)"/>
                        <ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(150 12 12)"/>
                        <circle cx="12" cy="12" r="1.5"/>
                    </svg>`,
            node: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/>
                        <path d="M12 3v18M12 12l8-4.5M12 12L4 7.5"/>
                   </svg>`,
            python: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M12 2c4.4 0 5 1.6 5 4v2h-4V8h-2V6H7V5c0-1.7 1.3-3 5-3zM12 22c-4.4 0-5-1.6-5-4v-2h4v1h2v2h4v1c0 1.7-1.3 3-5 3z"/>
                        <path d="M17 14v1.5M7 10V8.5"/>
                     </svg>`,
            css: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M20 4l-2 14.5-6 3.5-6-3.5L4 4h16z"/>
                    <path d="M8.5 8h7l-1 5.5-2.5 1.5-2.5-1.5-.2-1.5"/>
                  </svg>`,
            db: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                    <ellipse cx="12" cy="5" rx="9" ry="3"/>
                    <path d="M3 5v6c0 1.66 4 3 9 3s9-1.34 9-3V5"/>
                    <path d="M3 11v6c0 1.66 4 3 9 3s9-1.34 9-3v-6"/>
                 </svg>`
        };

        return svgIcons[iconLower] || `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                                            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                                       </svg>`;
    }

    // --- CARGAR DATOS DEL PORTAFOLIO DESDE EL ARCHIVO JSON ---
    async function loadPortfolioData() {
        try {
            const response = await fetch('portfolio.json');
            if (!response.ok) {
                throw new Error('No se pudo cargar el archivo portfolio.json');
            }
            const data = await response.json();
            renderPortfolio(data);
        } catch (error) {
            console.error('Error cargando portafolio:', error);
            // Cargar datos de respaldo para asegurar que el sitio no quede en blanco
            loadFallbackData();
        }
    }

    // --- RENDERIZAR DATOS EN EL DOM ---
    function renderPortfolio(data) {
        // 1. Información Personal
        if (data.personalInfo) {
            const info = data.personalInfo;
            if (ui.profileAvatar) ui.profileAvatar.src = info.avatar || 'https://api.dicebear.com/7.x/bottts/svg?seed=Alex';
            if (ui.profileLocationText) ui.profileLocationText.textContent = info.location || 'Buenos Aires, Argentina';
            
            // Un título moderno combinando texto degradado
            if (ui.heroTitle) {
                const words = info.title.split(' & ');
                if (words.length > 1) {
                    ui.heroTitle.innerHTML = `${info.name} • <span class="glow-text">${words[0]}</span> & ${words[1]}`;
                } else {
                    ui.heroTitle.innerHTML = `${info.name} • <span class="glow-text">${info.title}</span>`;
                }
            }
            if (ui.heroAbout) ui.heroAbout.textContent = info.about;
            if (ui.footerName) ui.footerName.textContent = info.name;
            
            // Configurar el título de la pestaña del navegador
            document.title = `${info.name} — Portafolio Estelar`;
        }

        // 2. Lenguajes / Habilidades
        if (data.languages && ui.languagesContainer) {
            ui.languagesContainer.innerHTML = '';
            data.languages.forEach(lang => {
                const card = document.createElement('div');
                card.className = 'language-card glass-card';
                
                card.innerHTML = `
                    <div class="language-header">
                        <div class="language-icon-wrapper">
                            ${getTechIcon(lang.icon)}
                        </div>
                        <span class="language-level-badge">${lang.level}</span>
                    </div>
                    <h3 class="language-name">${lang.name}</h3>
                    <span class="language-category-tag">${lang.category}</span>
                `;
                ui.languagesContainer.appendChild(card);
            });
        }

        // 3. Proyectos
        if (data.projects && ui.projectsContainer) {
            ui.projectsContainer.innerHTML = '';
            data.projects.forEach(project => {
                const card = document.createElement('div');
                card.className = 'project-card glass-card';

                const techBadges = project.technologies.map(tech => `<span class="tech-badge">${tech}</span>`).join('');
                
                card.innerHTML = `
                    <div class="project-image-container">
                        <img src="${project.image}" alt="${project.title}" class="project-image" loading="lazy">
                    </div>
                    <div class="project-body">
                        <h3 class="project-title">${project.title}</h3>
                        <p class="project-desc">${project.description}</p>
                        <div class="tech-badge-container">
                            ${techBadges}
                        </div>
                        <div class="project-links">
                            ${project.github && project.github !== '#' ? `
                                <a href="${project.github}" target="_blank" rel="noopener noreferrer" class="project-link-btn">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                        <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/>
                                    </svg>
                                    <span>GitHub</span>
                                </a>
                            ` : ''}
                            ${project.demo && project.demo !== '#' ? `
                                <a href="${project.demo}" target="_blank" rel="noopener noreferrer" class="project-link-btn">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                                        <polyline points="15 3 21 3 21 9"/>
                                        <line x1="10" y1="14" x2="21" y2="3"/>
                                    </svg>
                                    <span>Demo en Vivo</span>
                                </a>
                            ` : ''}
                        </div>
                    </div>
                `;
                ui.projectsContainer.appendChild(card);
            });
        }

        // 4. Canales de Contacto (Mail, GitHub, Discord, LinkedIn)
        if (data.contact && ui.contactContainer) {
            ui.contactContainer.innerHTML = '';
            const contacts = data.contact;

            const contactItems = [];

            if (contacts.email) {
                contactItems.push({
                    type: 'email',
                    title: 'Correo Electrónico',
                    value: contacts.email,
                    href: `mailto:${contacts.email}`,
                    icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                                <polyline points="22,6 12,13 2,6"/>
                           </svg>`
                });
            }

            if (contacts.github) {
                contactItems.push({
                    type: 'github',
                    title: 'GitHub',
                    value: contacts.github.replace('https://github.com/', '@'),
                    href: contacts.github,
                    icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/>
                           </svg>`
                });
            }

            if (contacts.discord) {
                contactItems.push({
                    type: 'discord',
                    title: 'Discord',
                    value: 'Conectar en Discord',
                    href: contacts.discord,
                    icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                                <circle cx="12" cy="12" r="10"/>
                                <path d="M8.5 10c-.8 0-1.5.7-1.5 1.5s.7 1.5 1.5 1.5 1.5-.7 1.5-1.5-.7-1.5-1.5-1.5zm7 0c-.8 0-1.5.7-1.5 1.5s.7 1.5 1.5 1.5 1.5-.7 1.5-1.5-.7-1.5-1.5-1.5z"/>
                                <path d="M17 16c-1-1.5-3-2-5-2s-4 .5-5 2"/>
                           </svg>`
                });
            }

            if (contacts.linkedin) {
                contactItems.push({
                    type: 'linkedin',
                    title: 'LinkedIn',
                    value: 'Conectar en LinkedIn',
                    href: contacts.linkedin,
                    icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/>
                                <rect x="2" y="9" width="4" height="12"/>
                                <circle cx="4" cy="4" r="2"/>
                           </svg>`
                });
            }

            contactItems.forEach(item => {
                const card = document.createElement('a');
                card.className = `contact-card glass-card ${item.type}`;
                card.href = item.href;
                card.target = item.type !== 'email' ? '_blank' : '_self';
                card.rel = 'noopener noreferrer';

                card.innerHTML = `
                    <div class="contact-icon">
                        ${item.icon}
                    </div>
                    <div class="contact-details">
                        <span class="contact-title">${item.title}</span>
                        <span class="contact-value">${item.value}</span>
                    </div>
                `;
                ui.contactContainer.appendChild(card);
            });
        }
    }

    // --- DATOS DE RESPALDO (Por seguridad en caso de error de fetch) ---
    function loadFallbackData() {
        const fallback = {
            personalInfo: {
                name: "Alex Mercer",
                title: "Desarrollador Full Stack & Diseñador de Experiencias",
                about: "Construyo interfaces de usuario táctiles, envolventes y sistemas robustos en la nube. Me apasiona unir la exactitud del desarrollo con la plasticidad del diseño interactivo.",
                location: "Buenos Aires, Argentina",
                avatar: "https://api.dicebear.com/7.x/bottts/svg?seed=Alex"
            },
            contact: {
                email: "alex.mercer@example.com",
                github: "https://github.com/alexmercer",
                discord: "https://discord.gg/inviteCode"
            },
            languages: [
                { "name": "JavaScript", "level": "Experto", "category": "Frontend", "icon": "js" },
                { "name": "TypeScript", "level": "Avanzado", "category": "Frontend", "icon": "ts" },
                { "name": "React", "level": "Experto", "category": "Frontend", "icon": "react" },
                { "name": "Node.js", "level": "Avanzado", "category": "Backend", "icon": "node" }
            ],
            projects: [
                {
                    "title": "Celestia Engine",
                    "description": "Simulador interactivo celeste de alto rendimiento sobre HTML5 Canvas, con atenuaciones de gravedad cuadráticas.",
                    "technologies": ["HTML5 Canvas", "JavaScript", "Glassmorphism"],
                    "github": "#",
                    "demo": "#",
                    "image": "https://images.unsplash.com/photo-1506318137071-a8e063b4bec0?auto=format&fit=crop&w=600&q=80"
                }
            ]
        };
        renderPortfolio(fallback);
    }

    // --- INICIALIZACIÓN GENERAL ---
    syncUiWithConfig();
    resizeCanvas();
    loadPortfolioData();
    animationFrameId = requestAnimationFrame(animate);
});
