(() => {
    "use strict";

    const STORAGE_KEY = "phc_data_v1";
    const DEFAULTS = {
        profiles: [],
        medications: [],
        medicalDocuments: [],
        emergencyQr: null,
        immunizations: []
    };

    let state = JSON.parse(localStorage.getItem(STORAGE_KEY)) || { ...DEFAULTS };

    const apiRequest = async (action, payload = {}, options = {}) => {
        const requestOptions = {
            method: options.method || "POST",
            credentials: "same-origin",
            headers: options.headers || {},
            ...options
        };
        if (requestOptions.method === "GET") {
            delete requestOptions.body;
        } else if (payload instanceof FormData) {
            requestOptions.body = payload;
        } else {
            requestOptions.headers = {
                "Content-Type": "application/json",
                ...requestOptions.headers
            };
            requestOptions.body = JSON.stringify(payload);
        }
        const response = await fetch(`api.php?action=${encodeURIComponent(action)}`, requestOptions);
        const result = await response.json();
        if (!response.ok || result.success === false) {
            throw new Error(result.message || "Permintaan gagal diproses.");
        }
        return result;
    };

    const syncServerState = async () => {
        try {
            const result = await apiRequest("bootstrap", {}, { method: "GET", headers: {}, body: undefined });
            state = { ...DEFAULTS, ...result.data };
            state.profiles = state.profiles.map((profile) => ({
                ...profile,
                id: String(profile.id)
            }));
            state.medications = state.medications.map((medication) => ({
                ...medication,
                id: String(medication.id),
                memberId: medication.memberId == null ? "" : String(medication.memberId)
            }));
            state.medicalDocuments = state.medicalDocuments.map((document) => ({
                ...document,
                id: String(document.id),
                memberId: document.memberId == null ? "" : String(document.memberId),
                type: document.type || document.documentType,
                previewUrl: document.previewUrl || document.filePath,
                size: document.size || (document.fileSize ? formatServerFileSize(document.fileSize) : ""),
                date: document.date || (document.createdAt ? new Date(document.createdAt).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric"
                }) : "")
            }));
            state.immunizations = state.immunizations.map((immunization) => ({
                ...immunization,
                id: String(immunization.id),
                memberId: String(immunization.memberId),
                vaccine: immunization.vaccine || immunization.vaccineName || immunization.vaccine_code
            }));
            save();
            if (!sessionStorage.getItem("phc_server_synced")) {
                sessionStorage.setItem("phc_server_synced", "1");
                window.location.reload();
            }
            return true;
        } catch (error) {
            if (error.message !== "Silakan masuk terlebih dahulu.") {
                console.error(error);
            }
            return false;
        }
    };

    const formatServerFileSize = (size) => size < 1024 * 1024
        ? `${Math.max(1, Math.round(size / 1024))} KB`
        : `${(size / (1024 * 1024)).toFixed(1)} MB`;

    const save = () => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    };

    const toast = (el, message, error = false) => {
        el.textContent = message;
        el.hidden = false;
        if (error) {
            el.style.background = "#fdf3f0";
            el.style.color = "#8a4a3a";
            el.style.borderLeft = "4px solid #e88c71";
        } else {
            el.style.background = "var(--mint)";
            el.style.color = "var(--teal-dark)";
            el.style.borderLeft = "4px solid var(--teal)";
        }
        setTimeout(() => { el.hidden = true; }, 5000);
    };

    const clearStatus = (el) => {
        el.hidden = true;
        el.textContent = "";
    };

    document.querySelectorAll("[data-password-toggle]").forEach((button) => {
        button.addEventListener("click", () => {
            const input = document.getElementById(button.dataset.passwordToggle);
            if (!input) return;
            const showPassword = input.type === "password";
            input.type = showPassword ? "text" : "password";
            button.textContent = showPassword ? "Sembunyikan" : "Tampilkan";
            button.setAttribute("aria-label", showPassword
                ? `Sembunyikan ${input.name === "passwordConfirm" ? "ulangi kata sandi" : "kata sandi"}`
                : `Tampilkan ${input.name === "passwordConfirm" ? "ulangi kata sandi" : "kata sandi"}`);
            button.setAttribute("aria-pressed", String(showPassword));
        });
    });

    const menuToggle = document.querySelector(".menu-toggle");
    const navLinks = document.querySelector("#nav-links");

    if (menuToggle && navLinks) {
        const setMenuOpen = (isOpen) => {
            menuToggle.setAttribute("aria-expanded", String(isOpen));
            menuToggle.setAttribute("aria-label", isOpen ? "Tutup menu" : "Buka menu");
            navLinks.classList.toggle("open", isOpen);
        };

        menuToggle.addEventListener("click", () => {
            const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
            setMenuOpen(!isOpen);
        });

        navLinks.addEventListener("click", (event) => {
            if (event.target instanceof Element && event.target.closest("a")) {
                setMenuOpen(false);
            }
        });

        document.addEventListener("click", (event) => {
            if (
                menuToggle.getAttribute("aria-expanded") === "true" &&
                event.target instanceof Node &&
                !menuToggle.contains(event.target) &&
                !navLinks.contains(event.target)
            ) {
                setMenuOpen(false);
            }
        });

        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
                setMenuOpen(false);
                menuToggle.focus();
            }
        });

        window.addEventListener("resize", () => {
            if (window.innerWidth > 1400 && menuToggle.getAttribute("aria-expanded") === "true") {
                setMenuOpen(false);
            }
        });
    }

    const memberSelects = [
        document.querySelector("#medication-member"),
        document.querySelector("#medical-member"),
        document.querySelector("#consult-member"),
        document.querySelector("#immunization-member")
    ];

    const refreshMemberOptions = () => {
        memberSelects.forEach((select) => {
            if (!select) return;
            const currentValue = select.value;
            const optionsHtml = Array.from(select.options)
                .filter((o) => o.value === "")
                .map((o) => o.outerHTML)
                .join("");
            const profileOptions = state.profiles.map((p) =>
                `<option value="${p.id}">${escapeHtml(p.name)}</option>`
            ).join("");
            select.innerHTML = optionsHtml + profileOptions;
            if ([...select.options].some((o) => o.value === currentValue)) {
                select.value = currentValue;
            }
        });
    };

    const articleFilters = document.querySelectorAll(".article-filter");
    const articleCards = document.querySelectorAll(".article-card");
    const articleStatus = document.querySelector(".article-result-status");
    const articleDialog = document.querySelector(".article-dialog");

    const articleContent = {
        gizi: {
            category: "Gizi",
            title: "Pola Makan Sehat untuk Lansia",
            body: "<p>Pola makan lansia sebaiknya menyediakan energi yang cukup dari makanan bergizi, tanpa berlebihan pada gula, garam, dan lemak jenuh.</p><h3>Hal yang dapat diterapkan</h3><ul><li>Makan sayur, buah, sumber protein, dan karbohidrat utuh secara seimbang.</li><li>Pastikan tubuh cukup terhidrasi dan sesuaikan tekstur makanan bila sulit menelan.</li><li>Batasi makanan tinggi garam, gula, serta lemak jenuh.</li></ul><h3>Kapan perlu bantuan?</h3><p>Jika terjadi penurunan nafsu makan, berat badan turun, atau kesulitan menelan, konsultasikan dengan dokter atau ahli gizi.</p>"
        },
        tidur: {
            category: "Tidur",
            title: "Tidur Nyenyak untuk Kesehatan Mental",
            body: "<p>Kualitas tidur memengaruhi suasana hati, konsentrasi, dan daya tahan tubuh. Rutinitas yang konsisten dapat membantu tidur lebih nyenyak.</p><h3>Cara menjaga rutinitas tidur</h3><ul><li>Tidur dan bangun pada jam yang sama setiap hari.</li><li>Kurangi layar, kopi, dan aktivitas berat menjelang tidur.</li><li>Ciptakan ruang tidur yang tenang, gelap, dan nyaman.</li></ul><p>Jika insomnia berlangsung lama atau mengganggu aktivitas sehari-hari, bicarakan dengan tenaga kesehatan.</p>"
        },
        olahraga: {
            category: "Olahraga",
            title: "Olahraga Ringan untuk Lansia",
            body: "<p>Aktivitas ringan secara teratur dapat membantu menjaga kekuatan, keseimbangan, dan mobilitas. Mulailah perlahan dan sesuaikan dengan kemampuan.</p><h3>Contoh gerakan aman</h3><ul><li>Jalan santai 10–20 menit bila kondisi memungkinkan.</li><li>Peregangan ringan untuk bahu, pinggang, dan kaki.</li><li>Latihan keseimbangan sambil berpegangan pada kursi yang kokoh.</li></ul><p>Hentikan aktivitas jika terasa nyeri, pusing, sesak napas, atau tidak nyaman, lalu cari bantuan medis.</p>"
        },
        jantung: {
            category: "Jantung",
            title: "Mengenal Hipertensi dan Pengendaliannya",
            body: "<p>Hipertensi adalah tekanan darah yang tetap tinggi dan sering tidak menimbulkan gejala. Pemeriksaan rutin penting untuk mendeteksi perubahan.</p><h3>Pencegahan dan pengendalian</h3><ul><li>Kurangi garam serta makanan olahan.</li><li>Bergerak secara teratur dan pertahankan berat badan sehat.</li><li>Ikuti jadwal pemeriksaan dan aturan obat dari dokter.</li></ul><p>Tekanan darah sangat tinggi, nyeri dada, atau sesak napas memerlukan penanganan medis segera.</p>"
        },
        gigi: {
            category: "Gigi",
            title: "Kesehatan Gigi dan Mulut untuk Semua Usia",
            body: "<p>Perawatan gigi dan mulut membantu mencegah karies, penyakit gusi, bau mulut, serta masalah menelan atau makan.</p><h3>Perawatan harian</h3><ul><li>Sikat gigi dua kali sehari menggunakan pasta gigi berfluorida.</li><li>Bersihkan sela gigi dengan benang gigi atau alat yang direkomendasikan.</li><li>Periksa gigi secara rutin dan segera bila ada nyeri atau perdarahan gusi.</li></ul>"
        },
        mental: {
            category: "Mental",
            title: "Mengenali Gejala Dini Depresi pada Lansia",
            body: "<p>Depresi bukan bagian normal dari penuaan. Perubahan suasana hati yang menetap atau hilangnya minat perlu diperhatikan.</p><h3>Tanda yang perlu dicermati</h3><ul><li>Kesedihan atau kehilangan minat yang berlangsung hampir setiap hari.</li><li>Perubahan tidur, nafsu makan, atau energi.</li><li>Menarik diri dari keluarga dan kegiatan.</li></ul><p>Bila ada pikiran untuk menyakiti diri sendiri, segera cari bantuan darurat atau hubungi layanan kesehatan terdekat.</p>"
        }
    };

    if (articleFilters.length > 0 && articleCards.length > 0) {
        articleFilters.forEach((filter) => {
            filter.addEventListener("click", () => {
                const category = filter.dataset.category;
                let visibleCount = 0;

                articleFilters.forEach((item) => {
                    const selected = item === filter;
                    item.classList.toggle("active", selected);
                    item.setAttribute("aria-pressed", String(selected));
                });

                articleCards.forEach((card) => {
                    const visible = category === "Semua" || card.dataset.category === category;
                    card.hidden = !visible;
                    if (visible) visibleCount += 1;
                });

                articleStatus.textContent = category === "Semua"
                    ? `Menampilkan semua ${visibleCount} artikel.`
                    : `Menampilkan ${visibleCount} artikel kategori ${category}.`;
            });
        });
    }

    if (articleDialog) {
        const dialogTitle = articleDialog.querySelector("#article-dialog-title");
        const dialogCategory = articleDialog.querySelector(".article-dialog-category");
        const dialogBody = articleDialog.querySelector(".article-dialog-body");
        const closeButton = articleDialog.querySelector(".article-dialog-close");
        let articleTrigger = null;

        document.querySelectorAll(".article-read").forEach((button) => {
            button.addEventListener("click", () => {
                const article = articleContent[button.dataset.article];
                if (!article) return;
                articleTrigger = button;
                dialogCategory.textContent = article.category;
                dialogTitle.textContent = article.title;
                dialogBody.innerHTML = article.body;
                articleDialog.showModal();
            });
        });

        closeButton.addEventListener("click", () => articleDialog.close());
        articleDialog.addEventListener("click", (event) => {
            if (event.target === articleDialog) articleDialog.close();
        });
        articleDialog.addEventListener("close", () => {
            articleTrigger?.focus();
        });
    }

    const escapeHtml = (text) => {
        const div = document.createElement("div");
        div.textContent = text;
        return div.innerHTML;
    };

    const today = new Date();
    today.setMinutes(today.getMinutes() - today.getTimezoneOffset());

    const registrationForm = document.querySelector("#registration-form");
    const registrationPassword = document.querySelector("#register-password");
    const registrationPasswordConfirm = document.querySelector("#register-password-confirm");
    const registrationStatus = document.querySelector("#registration-status");

    if (registrationForm) {
        const registrationSubmit = registrationForm.querySelector('button[type="submit"]');

        registrationPasswordConfirm.addEventListener("input", () => {
            registrationPasswordConfirm.setCustomValidity("");
        });

        registrationForm.addEventListener("input", () => {
            clearStatus(registrationStatus);
        });

        registrationForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            registrationPasswordConfirm.setCustomValidity("");

            if (!registrationForm.reportValidity()) {
                return;
            }

            if (registrationPassword.value !== registrationPasswordConfirm.value) {
                registrationPasswordConfirm.setCustomValidity("Kata sandi belum sama.");
                registrationPasswordConfirm.reportValidity();
                return;
            }

            registrationSubmit.disabled = true;
            try {
                await apiRequest("register", {
                    name: document.querySelector("#register-name").value.trim(),
                    family: document.querySelector("#register-family").value.trim(),
                    email: document.querySelector("#register-email").value.trim(),
                    password: registrationPassword.value
                });
                localStorage.removeItem(STORAGE_KEY);
                sessionStorage.removeItem("phc_server_synced");
                window.location.href = "profil.html";
            } catch (error) {
                toast(registrationStatus, error.message, true);
                registrationSubmit.disabled = false;
            }
        });

        registrationSubmit.disabled = false;
    }

    const profileForm = document.querySelector("#profile-form");
    const profileNameInput = document.querySelector("#member-name");
    const profileRelationshipInput = document.querySelector("#member-relationship");
    const profileBirthdateInput = document.querySelector("#member-birthdate");
    const profileBloodTypeInput = document.querySelector("#member-blood-type");
    const profileAllergiesInput = document.querySelector("#member-allergies");
    const profileList = document.querySelector("#profile-list");
    const profileEmpty = document.querySelector("#profile-empty");
    const profileCount = document.querySelector("#profile-count");
    const profileStatus = document.querySelector("#profile-status");

    if (profileForm) {
        const profileSubmit = profileForm.querySelector('button[type="submit"]');

        profileBirthdateInput.max = today.toISOString().slice(0, 10);

        const updateProfileCount = () => {
            const count = state.profiles.length;
            profileCount.textContent = `${count} profil`;
            profileEmpty.hidden = count > 0;
        };

        const renderProfiles = () => {
            profileList.innerHTML = "";
            state.profiles.forEach((profile) => {
                const card = document.createElement("article");
                card.className = "member-card";
                card.dataset.profileId = profile.id;

                const top = document.createElement("div");
                top.className = "member-card-top";

                const avatar = document.createElement("span");
                avatar.className = "member-avatar";
                avatar.setAttribute("aria-hidden", "true");
                avatar.textContent = profile.name.charAt(0).toLocaleUpperCase("id-ID");

                const identity = document.createElement("div");
                identity.className = "member-card-identity";
                const heading = document.createElement("h4");
                heading.textContent = profile.name;
                const relationship = document.createElement("p");
                relationship.textContent = profile.relationship;
                identity.append(heading, relationship);

                const removeButton = document.createElement("button");
                removeButton.className = "member-delete";
                removeButton.type = "button";
                removeButton.dataset.removeProfile = "";
                removeButton.setAttribute("aria-label", `Hapus profil ${profile.name}`);
                removeButton.textContent = "Hapus";

                top.append(avatar, identity, removeButton);
                card.append(top);

                const facts = document.createElement("ul");
                facts.className = "member-facts";
                if (profile.birthdate) {
                    const formattedBirthdate = new Date(`${profile.birthdate}T00:00:00`).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "long",
                        year: "numeric"
                    });
                    appendProfileFact(facts, "Tanggal lahir", formattedBirthdate);
                }
                if (profile.bloodType) {
                    appendProfileFact(facts, "Golongan darah", profile.bloodType);
                }
                if (profile.allergies) {
                    appendProfileFact(facts, "Alergi atau catatan penting", profile.allergies, true);
                }
                if (facts.children.length > 0) {
                    card.append(facts);
                }

                profileList.append(card);
            });
            updateProfileCount();
            refreshMemberOptions();
        };

        const appendProfileFact = (list, label, value, isWide = false) => {
            const item = document.createElement("li");
            if (isWide) {
                item.className = "member-fact-wide";
            }
            const term = document.createElement("strong");
            term.textContent = label;
            const description = document.createElement("span");
            description.textContent = value;
            item.append(term, description);
            list.append(item);
        };

        profileNameInput.addEventListener("input", () => {
            profileNameInput.setCustomValidity("");
        });

        profileForm.addEventListener("input", () => {
            clearStatus(profileStatus);
        });

        profileForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            profileNameInput.setCustomValidity(
                profileNameInput.value.trim() ? "" : "Masukkan nama anggota keluarga."
            );

            if (!profileForm.reportValidity()) {
                return;
            }

            const profile = {
                name: profileNameInput.value.trim(),
                relationship: profileRelationshipInput.value,
                birthdate: profileBirthdateInput.value,
                bloodType: profileBloodTypeInput.value,
                allergies: profileAllergiesInput.value.trim()
            };

            profileSubmit.disabled = true;
            try {
                const result = await apiRequest("create_profile", profile);
                profile.id = String(result.id);
                state.profiles.push(profile);
                save();
                renderProfiles();
                toast(profileStatus, `Profil ${profile.name} ditambahkan dan tersimpan.`);
                profileForm.reset();
                profileNameInput.focus();
            } catch (error) {
                toast(profileStatus, error.message, true);
            } finally {
                profileSubmit.disabled = false;
            }
        });

        profileList.addEventListener("click", async (event) => {
            if (!(event.target instanceof Element)) {
                return;
            }

            const removeButton = event.target.closest("[data-remove-profile]");
            if (!removeButton) {
                return;
            }

            const card = removeButton.closest(".member-card");
            const profileId = card.dataset.profileId;
            const memberName = state.profiles.find((p) => p.id === profileId)?.name ?? "";

            try {
                await apiRequest("delete_profile", { id: profileId });
                state.profiles = state.profiles.filter((p) => p.id !== profileId);
                state.medications = state.medications.filter((m) => m.memberId !== profileId);
                state.immunizations = state.immunizations.filter((i) => i.memberId !== profileId);
                save();
                renderProfiles();
                renderMedications();
                renderImmunizations();
                toast(profileStatus, `Profil ${memberName} dihapus.`);
            } catch (error) {
                toast(profileStatus, error.message, true);
            }
        });

        profileSubmit.disabled = false;
        renderProfiles();
    }

    const medicationForm = document.querySelector("#medication-form");
    const medicationNameInput = document.querySelector("#medication-name");
    const medicationTimeInput = document.querySelector("#medication-time");
    const medicationDoseInput = document.querySelector("#medication-dose");
    const medicationNoteInput = document.querySelector("#medication-note");
    const medicationList = document.querySelector("#medication-list");
    const medicationEmpty = document.querySelector("#medication-empty");
    const medicationCount = document.querySelector("#medication-count");
    const medicationStatus = document.querySelector("#medication-status");
    const medicationReminders = document.querySelector("#medication-reminders");
    const medicationTimers = new Map();

    if (medicationForm) {
        const medicationSubmit = medicationForm.querySelector('button[type="submit"]');

        const updateMedicationCount = () => {
            const count = state.medications.length;
            medicationCount.textContent = `${count} jadwal`;
            medicationEmpty.hidden = count > 0;
        };

        const renderMedications = () => {
            medicationList.innerHTML = "";
            [...state.medications].sort((a, b) => a.time.localeCompare(b.time)).forEach((med) => {
                const card = document.createElement("article");
                card.className = "medication-card";
                card.dataset.reminderId = med.id;

                const member = state.profiles.find((p) => p.id === med.memberId);
                const header = document.createElement("div");
                header.className = "medication-card-head";

                const time = document.createElement("time");
                time.className = "medication-time";
                time.dateTime = med.time;
                time.textContent = med.time;

                const title = document.createElement("div");
                title.className = "medication-card-title";
                const name = document.createElement("h4");
                name.textContent = med.name;
                const details = document.createElement("p");
                details.textContent = `${med.dose}${member ? ` · ${member.name}` : ""} · setiap hari`;
                title.append(name, details);

                const removeButton = document.createElement("button");
                removeButton.className = "medication-delete";
                removeButton.type = "button";
                removeButton.dataset.removeSchedule = "";
                removeButton.setAttribute("aria-label", `Hapus jadwal ${med.name}`);
                removeButton.textContent = "Hapus";

                header.append(time, title, removeButton);
                card.append(header);

                if (med.note) {
                    const note = document.createElement("p");
                    note.className = "medication-note";
                    note.textContent = med.note;
                    card.append(note);
                }

                medicationList.append(card);
                scheduleMedicationReminder(med);
            });
            updateMedicationCount();
        };

        const showMedicationReminder = (medicine) => {
            const alert = document.createElement("p");
            alert.className = "medication-reminder";

            const member = state.profiles.find((p) => p.id === medicine.memberId);
            const memberText = member ? ` untuk ${member.name}` : "";
            const noteText = medicine.note ? ` Catatan: ${medicine.note}` : "";
            const message = document.createElement("span");
            message.textContent = `Waktunya minum ${medicine.name}${memberText} (${medicine.dose}) pukul ${medicine.time}.${noteText}`;

            const dismiss = document.createElement("button");
            dismiss.type = "button";
            dismiss.dataset.dismissReminder = "";
            dismiss.setAttribute("aria-label", `Tutup pengingat ${medicine.name}`);
            dismiss.textContent = "Tutup";

            alert.append(message, dismiss);
            medicationReminders.append(alert);
            medicationReminders.hidden = false;
        };

        const scheduleMedicationReminder = (medicine) => {
            const now = new Date();
            const [hours, minutes] = medicine.time.split(":").map(Number);
            const nextReminder = new Date(now);
            nextReminder.setHours(hours, minutes, 0, 0);

            if (nextReminder <= now) {
                nextReminder.setDate(nextReminder.getDate() + 1);
            }

            const timer = window.setTimeout(() => {
                showMedicationReminder(medicine);
                const idx = state.medications.findIndex((m) => m.id === medicine.id);
                if (idx >= 0) {
                    scheduleMedicationReminder(state.medications[idx]);
                }
            }, nextReminder.getTime() - now.getTime());

            medicationTimers.set(medicine.id, timer);
        };

        medicationForm.addEventListener("input", () => {
            clearStatus(medicationStatus);
            const hasProfiles = state.profiles.length > 0;
            medicationSubmit.disabled = !hasProfiles;
        });

        medicationForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (!medicationForm.reportValidity()) {
                return;
            }

            const selectedMember = medicationForm.elements.namedItem("member");
            const medicine = {
                name: medicationNameInput.value.trim(),
                memberId: selectedMember.value || "",
                time: medicationTimeInput.value,
                dose: medicationDoseInput.value.trim(),
                note: medicationNoteInput.value.trim()
            };

            medicationSubmit.disabled = true;
            try {
                const result = await apiRequest("create_medication", medicine);
                medicine.id = String(result.id);
                state.medications.push(medicine);
                save();
                renderMedications();
                toast(medicationStatus, "Jadwal harian ditambahkan dan tersimpan.");
                medicationForm.reset();
                medicationNameInput.focus();
            } catch (error) {
                toast(medicationStatus, error.message, true);
            } finally {
                medicationSubmit.disabled = false;
            }
        });

        medicationList.addEventListener("click", async (event) => {
            if (!(event.target instanceof Element)) {
                return;
            }

            const removeButton = event.target.closest("[data-remove-schedule]");
            if (!removeButton) {
                return;
            }

            const card = removeButton.closest(".medication-card");
            const reminderId = card.dataset.reminderId;
            const medicineName = card.querySelector("h4").textContent;
            window.clearTimeout(medicationTimers.get(reminderId));
            medicationTimers.delete(reminderId);

            try {
                await apiRequest("delete_medication", { id: reminderId });
                state.medications = state.medications.filter((m) => m.id !== reminderId);
                save();
                renderMedications();
                toast(medicationStatus, `Jadwal ${medicineName} dihapus.`);
            } catch (error) {
                toast(medicationStatus, error.message, true);
            }
        });

        medicationReminders.addEventListener("click", (event) => {
            if (!(event.target instanceof Element)) {
                return;
            }

            const dismissButton = event.target.closest("[data-dismiss-reminder]");
            if (!dismissButton) {
                return;
            }

            dismissButton.closest(".medication-reminder").remove();
            medicationReminders.hidden = medicationReminders.children.length === 0;
        });

        medicationSubmit.disabled = false;
        renderMedications();
    }

    const medicalForm = document.querySelector("#medical-form");
    const medicalFilesInput = document.querySelector("#medical-files");
    const medicalTypeInput = document.querySelector("#medical-type");
    const medicalNoteInput = document.querySelector("#medical-note");
    const medicalMemberInput = document.querySelector("#medical-member");
    const medicalFileSummary = document.querySelector("#medical-file-summary");
    const medicalList = document.querySelector("#medical-list");
    const medicalEmpty = document.querySelector("#medical-empty");
    const medicalCount = document.querySelector("#medical-count");
    const medicalStatus = document.querySelector("#medical-status");
    const allowedMedicalImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
    const maxMedicalFileSize = 5 * 1024 * 1024;
    const maxMedicalFiles = 5;

    if (medicalForm) {
        const medicalSubmit = medicalForm.querySelector('button[type="submit"]');

        const updateMedicalCount = () => {
            const count = state.medicalDocuments.length;
            medicalCount.textContent = `${count} dokumen`;
            medicalEmpty.hidden = count > 0;
        };

        const renderMedicalDocuments = () => {
            medicalList.innerHTML = "";
            [...state.medicalDocuments].reverse().forEach((doc) => {
                const card = document.createElement("article");
                card.className = "medical-document";
                card.dataset.docId = doc.id;

                const previewLink = document.createElement("a");
                previewLink.className = "medical-preview-link";
                previewLink.href = doc.previewUrl;
                previewLink.target = "_blank";
                previewLink.rel = "noopener noreferrer";
                previewLink.setAttribute("aria-label", `Buka pratinjau ${doc.fileName}`);

                const image = document.createElement("img");
                image.src = doc.previewUrl;
                image.alt = `Pratinjau ${doc.fileName}`;
                previewLink.append(image);

                const content = document.createElement("div");
                content.className = "medical-document-content";

                const top = document.createElement("div");
                top.className = "medical-document-top";
                const type = document.createElement("span");
                type.className = "medical-document-type";
                type.textContent = doc.type;

                const removeButton = document.createElement("button");
                removeButton.className = "medical-delete";
                removeButton.type = "button";
                removeButton.dataset.removeDocument = "";
                removeButton.setAttribute("aria-label", `Hapus dokumen ${doc.fileName}`);
                removeButton.textContent = "Hapus";
                top.append(type, removeButton);

                const title = document.createElement("h4");
                title.className = "medical-document-title";
                title.textContent = doc.fileName;

                const metadata = document.createElement("p");
                metadata.className = "medical-document-meta";
                const member = state.profiles.find((p) => p.id === doc.memberId);
                const memberText = member ? ` · ${member.name}` : "";
                metadata.textContent = `${doc.size} · ${doc.date}${memberText}`;

                content.append(top, title, metadata);
                if (doc.note) {
                    const note = document.createElement("p");
                    note.className = "medical-document-note";
                    note.textContent = doc.note;
                    content.append(note);
                }

                card.append(previewLink, content);
                medicalList.append(card);
            });
            updateMedicalCount();
        };

        const formatMedicalFileSize = (size) => {
            if (size < 1024 * 1024) {
                return `${Math.max(1, Math.round(size / 1024))} KB`;
            }
            return `${(size / (1024 * 1024)).toFixed(1)} MB`;
        };

        medicalFilesInput.addEventListener("change", () => {
            const files = Array.from(medicalFilesInput.files);
            medicalFilesInput.setCustomValidity("");
            clearStatus(medicalStatus);
            medicalFileSummary.textContent = files.length
                ? `${files.length} foto dipilih${files.length === 1 ? `: ${files[0].name}` : "."}`
                : "";
        });

        medicalForm.addEventListener("input", () => {
            clearStatus(medicalStatus);
        });

        medicalForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            medicalFilesInput.setCustomValidity("");
            if (!medicalForm.reportValidity()) {
                return;
            }

            const files = Array.from(medicalFilesInput.files);
            if (files.length > maxMedicalFiles) {
                medicalFilesInput.setCustomValidity(`Pilih maksimal ${maxMedicalFiles} foto sekaligus.`);
                medicalFilesInput.reportValidity();
                return;
            }

            const unsupportedFile = files.find((file) => !allowedMedicalImageTypes.has(file.type));
            if (unsupportedFile) {
                medicalFilesInput.setCustomValidity("Gunakan foto JPG, PNG, atau WEBP.");
                medicalFilesInput.reportValidity();
                return;
            }

            const oversizedFile = files.find((file) => file.size > maxMedicalFileSize);
            if (oversizedFile) {
                medicalFilesInput.setCustomValidity("Ukuran setiap foto maksimal 5 MB.");
                medicalFilesInput.reportValidity();
                return;
            }

            const selectedMember = medicalMemberInput.selectedOptions[0];
            const details = {
                type: medicalTypeInput.value,
                member: medicalMemberInput.value ? selectedMember.textContent : "",
                memberId: medicalMemberInput.value || "",
                note: medicalNoteInput.value.trim(),
                date: new Intl.DateTimeFormat("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric"
                }).format(new Date())
            };

            const newDocs = [];
            for (const file of files) {
                const formData = new FormData();
                formData.append("file", file);
                formData.append("documentType", details.type);
                formData.append("memberId", details.memberId);
                formData.append("note", details.note);
                const result = await apiRequest("create_document", formData);
                newDocs.push({
                    id: String(result.id),
                    fileName: file.name,
                    size: formatMedicalFileSize(file.size),
                    previewUrl: result.filePath,
                    type: details.type,
                    memberId: details.memberId,
                    note: details.note,
                    date: details.date
                });
            }

            state.medicalDocuments.push(...newDocs);
            save();
            renderMedicalDocuments();
            toast(medicalStatus, `${files.length} foto ditambahkan ke arsip dan tersimpan.`);
            medicalForm.reset();
            medicalFileSummary.textContent = "";
        });

        medicalList.addEventListener("click", async (event) => {
            if (!(event.target instanceof Element)) {
                return;
            }

            const removeButton = event.target.closest("[data-remove-document]");
            if (!removeButton) {
                return;
            }

            const card = removeButton.closest(".medical-document");
            const docId = card.dataset.docId;
            const doc = state.medicalDocuments.find((d) => d.id === docId);
            const fileName = card.querySelector(".medical-document-title").textContent;

            try {
                await apiRequest("delete_document", { id: docId });
                state.medicalDocuments = state.medicalDocuments.filter((d) => d.id !== docId);
                save();
                renderMedicalDocuments();
                toast(medicalStatus, `Dokumen ${fileName} dihapus.`);
            } catch (error) {
                toast(medicalStatus, error.message, true);
            }
        });

        medicalSubmit.disabled = false;
        renderMedicalDocuments();
    }

    const medicineDatabase = {
        demam: [
            { name: "Paracetamol", category: "Demam dan Sakit Kepala", usage: "Menurunkan demam dan meredakan nyeri ringan hingga sedang", dose: "500mg, 1-2 tablet setiap 4-6 jam" },
            { name: "Ibuprofen", category: "Demam dan Sakit Kepala", usage: "Menurunkan demam, anti-inflamasi, dan pereda nyeri", dose: "200-400mg, setiap 6-8 jam setelah makan" },
            { name: "Aspirin", category: "Demam dan Sakit Kepala", usage: "Menurunkan demam dan pereda nyeri (tidak untuk anak di bawah 12 tahun)", dose: "300-500mg, setiap 4-6 jam" }
        ],
        flu: [
            { name: "Obat Batuk", category: "Flu, Batuk, dan Pilek", usage: "Meredakan batuk pilek dan iritasi tenggorokan", dose: "Sesuai aturan pada kemasan obat" },
            { name: "Dekongestan", category: "Flu, Batuk, dan Pilek", usage: "Membuka hidung tersumbat akibat pilek", dose: "Sesuai aturan pada kemasan obat" },
            { name: "Vitamin C", category: "Flu, Batuk, dan Pilek", usage: "Mengimunitas tubuh selama sembuh dari flu", dose: "500-1000mg per hari" }
        ],
        maag: [
            { name: "Antasida", category: "Maag dan Asam Lambung", usage: "Mengurangi asam lambung dan meredakan perut mules", dose: "Sesuai aturan pada kemasan obat" },
            { name: "Omeprazol", category: "Maag dan Asam Lambung", usage: "Menurunkan produksi asam lambung", dose: "20mg, sekali sehari sebelum sarapan" },
            { name: "Sucralfat", category: "Maag dan Asam Lambung", usage: "Melindungi dinding perut dari asam lambung", dose: "1gram, 4 kali sehari sebelum makan" }
        ],
        diare: [
            { name: "ORS", category: "Diare", usage: "Mencegah dehidrasi akibat diare", dose: "1 sachet larutkan dalam air, minum setelah setiap buang air besar" },
            { name: "Loperamid", category: "Diare", usage: "Mengurangi frekensi buang air besar", dose: "2mg setelah setiap buang air besar, maksimal 6 tablet per hari" },
            { name: "Probiotik", category: "Diare", usage: "Membantu pulihkan flora usus setelah diare", dose: "Sesuai aturan pada kemasan obat" }
        ],
        "tekanan-darah": [
            { name: "Amlodipin", category: "Tekanan Darah Tinggi", usage: "Mendilatasi pembuluh darah dan menurunkan tekanan darah", dose: "5-10mg, sekali sehari" },
            { name: "Losartan", category: "Tekanan Darah Tinggi", usage: "Memblokir hormoni yang menyusutkan pembuluh darah", dose: "25-50mg, sekali sehari" },
            { name: "Hydroklorotiazida", category: "Tekanan Darah Tinggi", usage: "Mengeluarkan kelebihan air dan garam melalui kencing", dose: "12.5-25mg, sekali sehari" }
        ],
        diabetes: [
            { name: "Metformin", category: "Diabetes", usage: "Menurunkan kadar gula darah dan meningkatkan sensitivitas insulin", dose: "500mg, 2-3 kali sehari setelah makan" },
            { name: "Glimepiride", category: "Diabetes", usage: "Merangsang produksi insulin dari pankreas", dose: "1-2mg, sekali sehari sebelum sarapan" },
            { name: "Insulin", category: "Diabetes", usage: "Menggantikan insulin yang kurang pada tubuh", dose: "Sesuai resep dokter" }
        ],
        kolesterol: [
            { name: "Atorvastatin", category: "Kolesterol Tinggi", usage: "Menurunkan kolesterol LDL dan trigliserida", dose: "10-20mg, sekali sehari" },
            { name: "Simvastatin", category: "Kolesterol Tinggi", usage: "Mengurangi produksi kolesterol di hati", dose: "20-40mg, sekali sehari pada malam hari" },
            { name: "Rosuvastatin", category: "Kolesterol Tinggi", usage: "Menurunkan kolesterol dan mencegah penyakit jantung", dose: "5-20mg, sekali sehari" }
        ],
        asma: [
            { name: "Salbutamol", category: "Asma dan Sesak Napas", usage: "Melengaskan pernapasan saat serangan asma", dose: "1-2 inhalasi sesuai kebutuhan" },
            { name: "Budesonide", category: "Asma dan Sesak Napas", usage: "Mengurangi peradangan saluran napas", dose: "Sesuai resep dokter" },
            { name: "Montelukast", category: "Asma dan Sesak Napas", usage: "Mencegah gejala asma dan alergi", dose: "10mg, sekali sehari pada malam hari" }
        ],
        alergi: [
            { name: "Loratadine", category: "Alergi", usage: "Meredakan gejala alergi tanpa mengantukkan", dose: "10mg, sekali sehari" },
            { name: "Cetirizine", category: "Alergi", usage: "Meredakan gatal, ruam, dan pilek alergi", dose: "10mg, sekali sehari" },
            { name: "Klorfeniramin", category: "Alergi", usage: "Meredakan gejala alergi dan pilek", dose: "4mg, setiap 4-6 jam sesuai kebutuhan" }
        ],
        nutrisi: [
            { name: "Multivitamin", category: "Vitamin dan Suplemen", usage: "Melengkapi kebutuhan nutrisi harian", dose: "1 tablet, sekali sehari" },
            { name: "Vitamin D", category: "Vitamin dan Suplemen", usage: "Mengimunitas dan kesehatan tulang", dose: "1000-2000 IU, sekali sehari" },
            { name: "Omega-3", category: "Vitamin dan Suplemen", usage: "Kesehatan jantung dan otak", dose: "1000mg, sekali sehari" }
        ]
    };

    const medicineCategoryInput = document.querySelector("#medicine-category");
    const medicineSearchInput = document.querySelector("#medicine-search");
    const medicineSearchBtn = document.querySelector("#medicine-search-btn");
    const medicineListEl = document.querySelector("#medicine-list");
    const medicineEmpty = document.querySelector("#medicine-empty");
    const medicineResultCount = document.querySelector("#medicine-result-count");
    const medicineSearchStatus = document.querySelector("#medicine-search-status");

    if (medicineCategoryInput) {
        const renderMedicineResults = (medicines) => {
            medicineListEl.innerHTML = "";
            medicineResultCount.textContent = `${medicines.length} obat`;
            medicineEmpty.hidden = medicines.length > 0;

            medicines.forEach((med) => {
                const card = document.createElement("article");
                card.className = "medicine-card";

                const head = document.createElement("div");
                head.className = "medicine-card-head";

                const category = document.createElement("span");
                category.className = "medicine-card-category";
                category.textContent = med.category;

                const nameDiv = document.createElement("div");
                nameDiv.className = "medicine-card-name";
                const name = document.createElement("h4");
                name.textContent = med.name;
                const desc = document.createElement("p");
                desc.textContent = med.usage;
                nameDiv.append(name, desc);

                const dose = document.createElement("span");
                dose.className = "medicine-card-usage";
                dose.innerHTML = `<strong>Dosis:</strong> ${med.dose}`;

                head.append(category, nameDiv);
                card.append(head, dose);
                medicineListEl.append(card);
            });
        };

        const searchMedicines = () => {
            clearStatus(medicineSearchStatus);
            const category = medicineCategoryInput.value;
            const query = medicineSearchInput.value.trim().toLowerCase();

            let results = [];
            if (category && medicineDatabase[category]) {
                results = medicineDatabase[category];
            }

            if (query) {
                results = results.filter((med) =>
                    med.name.toLowerCase().includes(query) ||
                    med.usage.toLowerCase().includes(query) ||
                    med.category.toLowerCase().includes(query)
                );
            } else if (!category) {
                medicineSearchStatus.textContent = "Pilih kategori penyakit atau masukkan gejala.";
                medicineSearchStatus.hidden = false;
                renderMedicineResults([]);
                return;
            }

            renderMedicineResults(results);
        };

        medicineCategoryInput.addEventListener("change", () => {
            medicineSearchInput.value = "";
            searchMedicines();
        });

        medicineSearchInput.addEventListener("input", () => {
            searchMedicines();
        });

        medicineSearchBtn.addEventListener("click", () => {
            searchMedicines();
        });
    }

    const consultMemberInput = document.querySelector("#consult-member");
    const consultForm = document.querySelector("#konsultasi")?.querySelector("form");
    const consultNameInput = document.querySelector("#consult-name");
    const consultSpecialistInput = document.querySelector("#consult-specialist");
    const consultComplaintInput = document.querySelector("#consult-complaint");
    const consultMethodInput = document.querySelector("#consult-method");
    const consultRequestBtn = document.querySelector("#consult-request-btn");
    const consultStatus = document.querySelector("#consult-status");

    const refreshConsultMembers = () => {
        if (!consultMemberInput) return;
        consultMemberInput.innerHTML = '<option value="">Saya sendiri</option>' +
            state.profiles.map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join("");
    };

    if (consultRequestBtn) {
        consultRequestBtn.addEventListener("click", async () => {
            clearStatus(consultStatus);
            if (!consultNameInput.value.trim()) {
                consultNameInput.setCustomValidity("Masukkan nama Anda.");
                consultNameInput.reportValidity();
                return;
            }
            if (!consultSpecialistInput.value) {
                consultSpecialistInput.setCustomValidity("Pilih spesialis dokter.");
                consultSpecialistInput.reportValidity();
                return;
            }
            if (!consultComplaintInput.value.trim()) {
                consultComplaintInput.setCustomValidity("Jelaskan keluhan Anda.");
                consultComplaintInput.reportValidity();
                return;
            }
            if (!consultMethodInput.value) {
                consultMethodInput.setCustomValidity("Pilih metode konsultasi.");
                consultMethodInput.reportValidity();
                return;
            }

            const member = consultMemberInput.value
                ? state.profiles.find((p) => p.id === consultMemberInput.value)?.name
                : "Saya sendiri";

            consultRequestBtn.disabled = true;
            try {
                await apiRequest("create_consultation", {
                    memberId: consultMemberInput.value,
                    name: consultNameInput.value.trim(),
                    specialist: consultSpecialistInput.value,
                    complaint: consultComplaintInput.value.trim(),
                    method: consultMethodInput.value
                });
                toast(consultStatus, `Konsultasi dengan dokter ${consultSpecialistInput.value} telah diajukan untuk ${member}.`);
                consultForm?.reset();
            } catch (error) {
                toast(consultStatus, error.message, true);
            } finally {
                consultRequestBtn.disabled = false;
            }
        });
    }

    const pharmacyCityInput = document.querySelector("#pharmacy-city");
    const pharmacyTypeInput = document.querySelector("#pharmacy-type");
    const pharmacySearchBtn = document.querySelector("#pharmacy-search-btn");
    const pharmacyListEl = document.querySelector("#pharmacy-list");
    const pharmacyEmpty = document.querySelector("#pharmacy-empty");
    const pharmacyResultCount = document.querySelector("#pharmacy-result-count");
    const pharmacyStatus = document.querySelector("#pharmacy-status");

    if (pharmacyCityInput) {
        const pharmacyDatabase = [
            { name: "Kimia Farma Semarang", type: "Apotek Umum", city: "Semarang Tengah", distance: "600 m", phone: "024-3512345", open24: false },
            { name: "Guardian Simpang Lima", type: "Apotek Umum", city: "Semarang Tengah", distance: "1.1 km", phone: "024-3545678", open24: true },
            { name: "Century Apotek Tembalang", type: "Apotek Umum", city: "Tembalang", distance: "2.3 km", phone: "024-7601234", open24: false },
            { name: "Apotek K-24 Genuk", type: "Apotek 24 Jam", city: "Genuk", distance: "3.2 km", phone: "024-6713456", open24: true },
            { name: "Apotek Melati Semarang", type: "Apotek Klinik", city: "Semarang Selatan", distance: "1.5 km", phone: "024-8317890", open24: false },
            { name: "Apotek Sehat Muda", type: "Apotek Umum", city: "Semarang Utara", distance: "2.8 km", phone: "024-6604321", open24: false },
            { name: "Kimia Farma Pandanaran", type: "Apotek Umum", city: "Semarang Tengah", distance: "900 m", phone: "024-3529876", open24: true },
            { name: "Apotek K-24 Tlogosari", type: "Apotek 24 Jam", city: "Semarang Utara", distance: "2.0 km", phone: "024-6511122", open24: true },
            { name: "Guardian Gajah Mada", type: "Apotek Umum", city: "Semarang Tengah", distance: "700 m", phone: "024-3534455", open24: false },
            { name: "Apotek Bersih Pedalangan", type: "Apotek Klinik", city: "Semarang Barat", distance: "3.5 km", phone: "024-7506789", open24: false }
        ];

        const renderPharmacyResults = (pharmacies) => {
            pharmacyListEl.innerHTML = "";
            pharmacyResultCount.textContent = `${pharmacies.length} apotek`;
            pharmacyEmpty.hidden = pharmacies.length > 0;

            pharmacies.forEach((pharm) => {
                const card = document.createElement("article");
                card.className = "pharmacy-card";

                const head = document.createElement("div");
                head.className = "pharmacy-card-head";

                const type = document.createElement("span");
                type.className = "pharmacy-card-type";
                type.textContent = pharm.type;

                const nameDiv = document.createElement("div");
                nameDiv.className = "pharmacy-card-name";
                const name = document.createElement("h4");
                name.textContent = pharm.name;
                const loc = document.createElement("p");
                loc.textContent = `${pharm.city} · ${pharm.phone}`;
                nameDiv.append(name, loc);

                const distance = document.createElement("span");
                distance.className = "pharmacy-card-distance";
                distance.textContent = pharm.open24 ? `Buka 24 jam · ${pharm.distance}` : pharm.distance;

                head.append(type, nameDiv);
                card.append(head, distance);
                pharmacyListEl.append(card);
            });
        };

        const searchPharmacies = () => {
            clearStatus(pharmacyStatus);
            const city = pharmacyCityInput.value.trim().toLowerCase();
            const type = pharmacyTypeInput.value;

            let results = pharmacyDatabase;
            if (city) {
                results = results.filter((p) => p.city.toLowerCase().includes(city));
            }
            if (type) {
                results = results.filter((p) => p.type === type);
            }

            renderPharmacyResults(results);
        };

        pharmacySearchBtn.addEventListener("click", () => {
            searchPharmacies();
        });

        pharmacyCityInput.addEventListener("input", () => {
            searchPharmacies();
        });

        pharmacyTypeInput.addEventListener("change", () => {
            searchPharmacies();
        });

        renderPharmacyResults(pharmacyDatabase);
    }

    const immunizationForm = document.querySelector("#immunization-form");
    const immunizationMemberInput = document.querySelector("#immunization-member");
    const immunizationVaccineInput = document.querySelector("#immunization-vaccine");
    const immunizationDateInput = document.querySelector("#immunization-date");
    const immunizationNoteInput = document.querySelector("#immunization-note");
    const immunizationListEl = document.querySelector("#immunization-list");
    const immunizationEmpty = document.querySelector("#immunization-empty");
    const immunizationCount = document.querySelector("#immunization-count");
    const immunizationStatus = document.querySelector("#immunization-status");

    if (immunizationForm) {
        const immunizationSubmit = immunizationForm.querySelector('button[type="submit"]');

        const updateImmunizationCount = () => {
            const count = state.immunizations.length;
            immunizationCount.textContent = `${count} jadwal`;
            immunizationEmpty.hidden = count > 0;
        };

        const renderImmunizations = () => {
            immunizationListEl.innerHTML = "";
            [...state.immunizations].sort((a, b) => new Date(a.date) - new Date(b.date)).forEach((imm) => {
                const card = document.createElement("article");
                card.className = "immunization-card";

                const member = state.profiles.find((p) => p.id === imm.memberId);

                const head = document.createElement("div");
                head.className = "immunization-card-head";

                const date = document.createElement("span");
                date.className = "immunization-card-date";
                date.textContent = new Date(imm.date).toLocaleDateString("id-ID");

                const nameDiv = document.createElement("div");
                nameDiv.className = "immunization-card-name";
                const name = document.createElement("h4");
                name.textContent = imm.vaccine;
                const desc = document.createElement("p");
                desc.textContent = member ? `untuk ${member.name}` : "untuk anggota keluarga";
                nameDiv.append(name, desc);

                const notes = document.createElement("span");
                notes.className = "immunization-card-notes";
                notes.textContent = imm.note ? `Catatan: ${imm.note}` : "Tidak ada catatan";

                head.append(date, nameDiv);
                card.append(head, notes);
                immunizationListEl.append(card);
            });
            updateImmunizationCount();
        };

        const refreshImmunizationMembers = () => {
            if (!immunizationMemberInput) return;
            immunizationMemberInput.innerHTML = '<option value="">Pilih anggota keluarga (anak)</option>' +
                state.profiles.map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join("");
        };

        immunizationForm.addEventListener("input", () => {
            clearStatus(immunizationStatus);
            const hasProfiles = state.profiles.length > 0;
            const allFilled = immunizationMemberInput.value &&
                immunizationVaccineInput.value &&
                immunizationDateInput.value;
            immunizationSubmit.disabled = !(hasProfiles && allFilled);
        });

        immunizationForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (!immunizationForm.reportValidity()) {
                return;
            }

            const immunization = {
                memberId: immunizationMemberInput.value,
                vaccine: immunizationVaccineInput.value,
                date: immunizationDateInput.value,
                note: immunizationNoteInput.value.trim()
            };

            immunizationSubmit.disabled = true;
            try {
                const result = await apiRequest("create_immunization", {
                    memberId: immunization.memberId,
                    vaccineCode: immunization.vaccine,
                    vaccineName: immunizationVaccineInput.selectedOptions[0].textContent,
                    date: immunization.date,
                    note: immunization.note
                });
                immunization.id = String(result.id);
                state.immunizations.push(immunization);
                save();
                renderImmunizations();
                toast(immunizationStatus, "Jadwal vaksinasi ditambahkan dan tersimpan.");
                immunizationForm.reset();
            } catch (error) {
                toast(immunizationStatus, error.message, true);
            } finally {
                immunizationSubmit.disabled = true;
            }
        });

        renderImmunizations();
        refreshImmunizationMembers();
    }

    refreshMemberOptions();
    refreshConsultMembers();

    const navLinksEl = document.querySelector("#nav-links");
    const navShellEl = document.querySelector(".nav.shell");
    if (navLinksEl && navShellEl && !document.querySelector(".nav-collapse-toggle")) {
        const navToggle = document.createElement("button");
        navToggle.type = "button";
        navToggle.className = "nav-collapse-toggle";
        navToggle.setAttribute("aria-controls", "nav-links");
        navToggle.setAttribute("aria-label", "Sembunyikan daftar navigasi");
        navToggle.setAttribute("aria-expanded", "true");
        navToggle.innerHTML = '<span class="toggle-label">Menu</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 9 6 6 6-6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        navLinksEl.insertAdjacentElement("afterend", navToggle);

        const setCollapsed = (collapsed) => {
            navLinksEl.classList.toggle("is-collapsed", collapsed);
            navToggle.setAttribute("aria-expanded", String(!collapsed));
            navToggle.setAttribute("aria-label", collapsed ? "Tampilkan daftar navigasi" : "Sembunyikan daftar navigasi");
        };

        const navMobileQuery = window.matchMedia("(max-width: 1400px)");
        setCollapsed(navMobileQuery.matches);

        navMobileQuery.addEventListener("change", (event) => {
            setCollapsed(event.matches);
        });

        navToggle.addEventListener("click", () => {
            setCollapsed(!navLinksEl.classList.contains("is-collapsed"));
        });

        navLinksEl.addEventListener("click", (event) => {
            if (event.target instanceof Element && event.target.closest("a")) {
                setCollapsed(true);
            }
        });

        document.addEventListener("click", (event) => {
            if (
                !navLinksEl.classList.contains("is-collapsed") &&
                event.target instanceof Node &&
                !navToggle.contains(event.target) &&
                !navLinksEl.contains(event.target)
            ) {
                setCollapsed(true);
            }
        });

        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape" && !navLinksEl.classList.contains("is-collapsed")) {
                setCollapsed(true);
                navToggle.focus();
            }
        });
    }

    syncServerState();

    const revealTargets = document.querySelectorAll(".feature-grid, .steps-grid, .impact-grid, .article-grid, .telemedicine-info, .pharmacy-layout, .medicine-search-layout, .immunization-layout, .emergency-qr-layout, .profile-layout, .medication-layout, .medical-layout");
    if (revealTargets.length > 0) {
        revealTargets.forEach((el) => el.classList.add("reveal"));
        document.body.classList.add("js-ready");
        if ("IntersectionObserver" in window) {
            const observer = new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-visible");
                        observer.unobserve(entry.target);
                    }
                });
            }, { threshold: 0.1, rootMargin: "0px 0px -48px 0px" });
            revealTargets.forEach((el) => observer.observe(el));
        } else {
            revealTargets.forEach((el) => el.classList.add("is-visible"));
        }
    }

})();
