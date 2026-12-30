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

        registrationForm.addEventListener("submit", (event) => {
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

            toast(registrationStatus, "Akun keluarga siap digunakan. Data disimpan di perangkat ini.");
            registrationPassword.value = "";
            registrationPasswordConfirm.value = "";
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

        profileForm.addEventListener("submit", (event) => {
            event.preventDefault();
            profileNameInput.setCustomValidity(
                profileNameInput.value.trim() ? "" : "Masukkan nama anggota keluarga."
            );

            if (!profileForm.reportValidity()) {
                return;
            }

            const profile = {
                id: `profile-${Date.now()}`,
                name: profileNameInput.value.trim(),
                relationship: profileRelationshipInput.value,
                birthdate: profileBirthdateInput.value,
                bloodType: profileBloodTypeInput.value,
                allergies: profileAllergiesInput.value.trim()
            };

            state.profiles.push(profile);
            save();
            renderProfiles();
            toast(profileStatus, `Profil ${profile.name} ditambahkan dan tersimpan.`);
            profileForm.reset();
            profileNameInput.focus();
        });

        profileList.addEventListener("click", (event) => {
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

            state.profiles = state.profiles.filter((p) => p.id !== profileId);
            state.medications = state.medications.filter((m) => m.memberId !== profileId);
            state.immunizations = state.immunizations.filter((i) => i.memberId !== profileId);
            save();
            renderProfiles();
            renderMedications();
            renderImmunizations();
            toast(profileStatus, `Profil ${memberName} dihapus.`);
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

        medicationForm.addEventListener("submit", (event) => {
            event.preventDefault();
            if (!medicationForm.reportValidity()) {
                return;
            }

            const selectedMember = medicationForm.elements.namedItem("member");
            const medicine = {
                id: `med-${Date.now()}`,
                name: medicationNameInput.value.trim(),
                memberId: selectedMember.value || "",
                time: medicationTimeInput.value,
                dose: medicationDoseInput.value.trim(),
                note: medicationNoteInput.value.trim()
            };

            state.medications.push(medicine);
            save();
            renderMedications();
            toast(medicationStatus, "Jadwal harian ditambahkan dan tersimpan.");
            medicationForm.reset();
            medicationNameInput.focus();
        });

        medicationList.addEventListener("click", (event) => {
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

            state.medications = state.medications.filter((m) => m.id !== reminderId);
            save();
            renderMedications();
            toast(medicationStatus, `Jadwal ${medicineName} dihapus.`);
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

        medicalForm.addEventListener("submit", (event) => {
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

            files.forEach((file) => {
                const doc = {
                    id: `meddoc-${Date.now()}-${Math.random().toString(36).slice(2)}`,
                    fileName: file.name,
                    size: formatMedicalFileSize(file.size),
                    previewUrl: URL.createObjectURL(file),
                    ...details
                };
                state.medicalDocuments.push(doc);
            });
            save();
            renderMedicalDocuments();
            toast(medicalStatus, `${files.length} foto ditambahkan ke arsip dan tersimpan.`);
            medicalForm.reset();
            medicalFileSummary.textContent = "";
        });

        medicalList.addEventListener("click", (event) => {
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
            if (doc && doc.previewUrl) {
                URL.revokeObjectURL(doc.previewUrl);
            }
            const fileName = card.querySelector(".medical-document-title").textContent;

            state.medicalDocuments = state.medicalDocuments.filter((d) => d.id !== docId);
            save();
            renderMedicalDocuments();
            toast(medicalStatus, `Dokumen ${fileName} dihapus.`);
        });

        medicalSubmit.disabled = false;
        renderMedicalDocuments();
    }

    const emergencyQrForm = document.querySelector("#emergency-qr-form");
    const emergencyQrNameInput = document.querySelector("#emergency-qr-name");
    const emergencyQrBloodInput = document.querySelector("#emergency-qr-blood");
    const emergencyQrContactInput = document.querySelector("#emergency-qr-contact");
    const emergencyQrAllergiesInput = document.querySelector("#emergency-qr-allergies");
    const emergencyQrCanvas = document.querySelector("#emergency-qr-canvas");
    const emergencyQrResult = document.querySelector("#emergency-qr-result");
    const emergencyQrPayload = document.querySelector("#emergency-qr-payload");
    const emergencyQrSize = document.querySelector("#emergency-qr-size");
    const emergencyQrStatus = document.querySelector("#emergency-qr-status");
    const emergencyQrDownload = document.querySelector("#emergency-qr-download");
    const qrCodeGenerator = window.qrcode;
    if (qrCodeGenerator) {
        qrCodeGenerator.stringToBytes = qrCodeGenerator.stringToBytesFuncs["UTF-8"];
    }

    if (emergencyQrForm) {
        const clearQr = () => {
            emergencyQrResult.hidden = true;
            emergencyQrCanvas.width = 0;
            emergencyQrCanvas.height = 0;
            emergencyQrPayload.textContent = "";
            emergencyQrSize.textContent = "";
            emergencyQrDownload.disabled = true;
        };

        emergencyQrForm.addEventListener("input", () => {
            const hadGeneratedQr = !emergencyQrResult.hidden;
            clearQr();
            if (hadGeneratedQr) {
                emergencyQrStatus.textContent = "Data berubah. Buat ulang QR agar isinya sesuai.";
                emergencyQrStatus.hidden = false;
            } else {
                emergencyQrStatus.textContent = "";
                emergencyQrStatus.hidden = true;
            }
        });

        emergencyQrForm.addEventListener("submit", (event) => {
            event.preventDefault();
            emergencyQrNameInput.setCustomValidity(emergencyQrNameInput.value.trim() ? "" : "Masukkan nama lengkap.");
            if (!emergencyQrForm.reportValidity()) {
                return;
            }

            const cleanText = (value) => value.trim().replace(/\s+/g, " ");
            const details = [
                "PHC Emergency",
                `Nama: ${cleanText(emergencyQrNameInput.value)}`
            ];
            if (emergencyQrBloodInput.value) {
                details.push(`Darah: ${emergencyQrBloodInput.value}`);
            }
            if (cleanText(emergencyQrAllergiesInput.value)) {
                details.push(`Alergi: ${cleanText(emergencyQrAllergiesInput.value)}`);
            }
            if (cleanText(emergencyQrContactInput.value)) {
                details.push(`Kontak: ${cleanText(emergencyQrContactInput.value)}`);
            }
            const payload = details.join("\n");
            const byteLength = new TextEncoder().encode(payload).length;
            const qr = qrCodeGenerator(0, "L");
            qr.addData(payload, "Byte");

            try {
                qr.make();
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : String(error);
                if (errorMessage.startsWith("code length overflow.")) {
                    emergencyQrStatus.textContent = "Informasi melebihi kapasitas maksimum QR. Ringkas informasi dan coba lagi.";
                } else {
                    console.error("Gagal membuat emergency QR.", error);
                    emergencyQrStatus.textContent = "QR gagal dibuat. Coba lagi atau gunakan browser lain.";
                }
                emergencyQrStatus.hidden = false;
                return;
            }

            const context = emergencyQrCanvas.getContext("2d");
            if (!context) {
                emergencyQrStatus.textContent = "Browser ini tidak dapat menggambar QR. Coba browser lain.";
                emergencyQrStatus.hidden = false;
                return;
            }

            const quietZone = 4;
            const moduleScale = 8;
            const moduleCount = qr.getModuleCount();
            const canvasSize = (moduleCount + quietZone * 2) * moduleScale;
            emergencyQrCanvas.width = canvasSize;
            emergencyQrCanvas.height = canvasSize;
            context.fillStyle = "#ffffff";
            context.fillRect(0, 0, canvasSize, canvasSize);
            context.fillStyle = "#173c38";
            for (let y = 0; y < moduleCount; y += 1) {
                for (let x = 0; x < moduleCount; x += 1) {
                    if (qr.isDark(y, x)) {
                        context.fillRect(
                            (x + quietZone) * moduleScale,
                            (y + quietZone) * moduleScale,
                            moduleScale,
                            moduleScale
                        );
                    }
                }
            }

            const version = (moduleCount - 17) / 4;
            emergencyQrCanvas.setAttribute("aria-label", `Kode QR darurat untuk ${cleanText(emergencyQrNameInput.value)}`);
            emergencyQrPayload.textContent = payload;
            emergencyQrSize.textContent = `${byteLength} byte · QR versi ${version}`;
            emergencyQrResult.hidden = false;
            emergencyQrDownload.disabled = false;
            emergencyQrStatus.textContent = "QR dibuat di perangkat ini saja. Pastikan informasi sudah benar sebelum membagikannya.";
            emergencyQrStatus.hidden = false;
        });

        emergencyQrDownload.addEventListener("click", () => {
            const link = document.createElement("a");
            link.download = "phc-emergency-qr.png";
            link.href = emergencyQrCanvas.toDataURL("image/png");
            document.body.append(link);
            link.click();
            link.remove();
        });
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
        consultRequestBtn.addEventListener("click", () => {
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

            toast(consultStatus, `Konsultasi dengan dokter ${consultSpecialistInput.value} telah diajukan untuk ${member}. Konfirmasi jadwal akan dikirim melalui email.`);
            consultForm?.reset();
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

        immunizationForm.addEventListener("submit", (event) => {
            event.preventDefault();
            if (!immunizationForm.reportValidity()) {
                return;
            }

            const immunization = {
                id: `imm-${Date.now()}`,
                memberId: immunizationMemberInput.value,
                vaccine: immunizationVaccineInput.value,
                date: immunizationDateInput.value,
                note: immunizationNoteInput.value.trim()
            };

            state.immunizations.push(immunization);
            save();
            renderImmunizations();
            toast(immunizationStatus, "Jadwal vaksinasi ditambahkan dan tersimpan.");
            immunizationForm.reset();
            immunizationSubmit.disabled = true;
        });

        renderImmunizations();
    }

    refreshMemberOptions();
    refreshConsultMembers();
    refreshImmunizationMembers();

    const navLinksEl = document.querySelector("#nav-links");
    const navShellEl = document.querySelector(".nav.shell");
    if (navLinksEl && navShellEl && !document.querySelector(".nav-collapse-toggle")) {
        const navToggle = document.createElement("button");
        navToggle.type = "button";
        navToggle.className = "nav-collapse-toggle";
        navToggle.setAttribute("aria-controls", "nav-links");
        navToggle.setAttribute("aria-label", "Sembunyikan daftar navigasi");
        navToggle.setAttribute("aria-expanded", "true");
        navToggle.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 9 6 6 6-6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        navLinksEl.insertAdjacentElement("afterend", navToggle);

        const setCollapsed = (collapsed) => {
            navLinksEl.classList.toggle("is-collapsed", collapsed);
            navToggle.setAttribute("aria-expanded", String(!collapsed));
            navToggle.setAttribute("aria-label", collapsed ? "Tampilkan daftar navigasi" : "Sembunyikan daftar navigasi");
        };

        setCollapsed(window.matchMedia("(max-width: 850px)").matches);

        navToggle.addEventListener("click", () => {
            setCollapsed(!navLinksEl.classList.contains("is-collapsed"));
        });
    }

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
