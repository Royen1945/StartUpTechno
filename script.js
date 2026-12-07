(() => {
    "use strict";

    const menuToggle = document.querySelector(".menu-toggle");
    const navLinks = document.querySelector("#nav-links");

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

    const registrationForm = document.querySelector("#registration-form");
    const registrationPassword = document.querySelector("#register-password");
    const registrationPasswordConfirm = document.querySelector("#register-password-confirm");
    const registrationStatus = document.querySelector("#registration-status");
    const registrationSubmit = registrationForm.querySelector('button[type="submit"]');

    registrationPasswordConfirm.addEventListener("input", () => {
        registrationPasswordConfirm.setCustomValidity("");
    });

    registrationForm.addEventListener("input", () => {
        registrationStatus.hidden = true;
        registrationStatus.textContent = "";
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

        registrationStatus.textContent = "Formulir valid, tetapi pendaftaran belum tersedia. Data tidak dikirim atau disimpan.";
        registrationStatus.hidden = false;
        registrationPassword.value = "";
        registrationPasswordConfirm.value = "";
    });

    registrationSubmit.disabled = false;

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
    const profileSubmit = profileForm.querySelector('button[type="submit"]');
    const medicationMemberInput = document.querySelector("#medication-member");
    const medicalMemberInput = document.querySelector("#medical-member");
    let nextProfileId = 0;

    const today = new Date();
    today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
    profileBirthdateInput.max = today.toISOString().slice(0, 10);

    profileNameInput.addEventListener("input", () => {
        profileNameInput.setCustomValidity("");
    });

    profileForm.addEventListener("input", () => {
        profileStatus.hidden = true;
        profileStatus.textContent = "";
    });

    const updateProfileCount = () => {
        const count = profileList.children.length;
        profileCount.textContent = `${count} profil`;
        profileEmpty.hidden = count > 0;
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

    profileForm.addEventListener("submit", (event) => {
        event.preventDefault();
        profileNameInput.setCustomValidity(
            profileNameInput.value.trim() ? "" : "Masukkan nama anggota keluarga."
        );

        if (!profileForm.reportValidity()) {
            return;
        }

        const name = profileNameInput.value.trim();
        const card = document.createElement("article");
        card.className = "member-card";
        const profileId = `profile-${++nextProfileId}`;
        card.dataset.profileId = profileId;

        const top = document.createElement("div");
        top.className = "member-card-top";

        const avatar = document.createElement("span");
        avatar.className = "member-avatar";
        avatar.setAttribute("aria-hidden", "true");
        avatar.textContent = name.charAt(0).toLocaleUpperCase("id-ID");

        const identity = document.createElement("div");
        identity.className = "member-card-identity";
        const heading = document.createElement("h4");
        heading.textContent = name;
        const relationship = document.createElement("p");
        relationship.textContent = profileRelationshipInput.value;
        identity.append(heading, relationship);

        const removeButton = document.createElement("button");
        removeButton.className = "member-delete";
        removeButton.type = "button";
        removeButton.dataset.removeProfile = "";
        removeButton.setAttribute("aria-label", `Hapus profil ${name}`);
        removeButton.textContent = "Hapus";

        top.append(avatar, identity, removeButton);
        card.append(top);

        const memberOption = document.createElement("option");
        memberOption.value = profileId;
        memberOption.textContent = name;
        medicationMemberInput.append(memberOption);
        const medicalMemberOption = memberOption.cloneNode(true);
        medicalMemberInput.append(medicalMemberOption);

        const facts = document.createElement("ul");
        facts.className = "member-facts";
        const birthdate = profileBirthdateInput.value;
        const bloodType = profileBloodTypeInput.value;
        const allergies = profileAllergiesInput.value.trim();

        if (birthdate) {
            const formattedBirthdate = new Date(`${birthdate}T00:00:00`).toLocaleDateString("id-ID", {
                day: "numeric",
                month: "long",
                year: "numeric"
            });
            appendProfileFact(facts, "Tanggal lahir", formattedBirthdate);
        }
        if (bloodType) {
            appendProfileFact(facts, "Golongan darah", bloodType);
        }
        if (allergies) {
            appendProfileFact(facts, "Alergi atau catatan penting", allergies, true);
        }
        if (facts.children.length > 0) {
            card.append(facts);
        }

        profileList.append(card);
        updateProfileCount();
        profileStatus.textContent = `Profil ${name} ditambahkan. Profil akan hilang saat halaman dimuat ulang.`;
        profileStatus.hidden = false;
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
        const memberName = card.querySelector("h4").textContent;
        const profileId = card.dataset.profileId;
        const memberOption = Array.from(medicationMemberInput.options).find((option) => option.value === profileId);
        if (memberOption) {
            memberOption.remove();
        }
        const medicalMemberOption = Array.from(medicalMemberInput.options).find((option) => option.value === profileId);
        if (medicalMemberOption) {
            medicalMemberOption.remove();
        }
        card.remove();
        updateProfileCount();
        profileStatus.textContent = `Profil ${memberName} dihapus.`;
        profileStatus.hidden = false;
    });

    profileSubmit.disabled = false;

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
    const medicationSubmit = medicationForm.querySelector('button[type="submit"]');
    const medicationTimers = new Map();
    let nextMedicationId = 0;

    const updateMedicationCount = () => {
        const count = medicationList.children.length;
        medicationCount.textContent = `${count} jadwal`;
        medicationEmpty.hidden = count > 0;
    };

    const showMedicationReminder = (medicine) => {
        const alert = document.createElement("p");
        alert.className = "medication-reminder";

        const message = document.createElement("span");
        const memberText = medicine.member ? ` untuk ${medicine.member}` : "";
        const noteText = medicine.note ? ` Catatan: ${medicine.note}` : "";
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

    const scheduleMedicationReminder = (card, medicine) => {
        const now = new Date();
        const [hours, minutes] = medicine.time.split(":").map(Number);
        const nextReminder = new Date(now);
        nextReminder.setHours(hours, minutes, 0, 0);

        if (nextReminder <= now) {
            nextReminder.setDate(nextReminder.getDate() + 1);
        }

        const reminderId = card.dataset.reminderId;
        const timer = window.setTimeout(() => {
            if (!card.isConnected) {
                medicationTimers.delete(reminderId);
                return;
            }

            showMedicationReminder(medicine);
            scheduleMedicationReminder(card, medicine);
        }, nextReminder.getTime() - now.getTime());

        medicationTimers.set(reminderId, timer);
    };

    medicationForm.addEventListener("input", () => {
        medicationStatus.hidden = true;
        medicationStatus.textContent = "";
    });

    medicationForm.addEventListener("submit", (event) => {
        event.preventDefault();
        if (!medicationForm.reportValidity()) {
            return;
        }

        const selectedMember = medicationMemberInput.selectedOptions[0];
        const medicine = {
            name: medicationNameInput.value.trim(),
            member: medicationMemberInput.value ? selectedMember.textContent : "",
            time: medicationTimeInput.value,
            dose: medicationDoseInput.value.trim(),
            note: medicationNoteInput.value.trim()
        };
        const card = document.createElement("article");
        card.className = "medication-card";
        card.dataset.time = medicine.time;
        card.dataset.reminderId = `reminder-${++nextMedicationId}`;

        const header = document.createElement("div");
        header.className = "medication-card-head";

        const time = document.createElement("time");
        time.className = "medication-time";
        time.dateTime = medicine.time;
        time.textContent = medicine.time;

        const title = document.createElement("div");
        title.className = "medication-card-title";
        const name = document.createElement("h4");
        name.textContent = medicine.name;
        const details = document.createElement("p");
        details.textContent = `${medicine.dose}${medicine.member ? ` · ${medicine.member}` : ""} · setiap hari`;
        title.append(name, details);

        const removeButton = document.createElement("button");
        removeButton.className = "medication-delete";
        removeButton.type = "button";
        removeButton.dataset.removeSchedule = "";
        removeButton.setAttribute("aria-label", `Hapus jadwal ${medicine.name}`);
        removeButton.textContent = "Hapus";

        header.append(time, title, removeButton);
        card.append(header);

        if (medicine.note) {
            const note = document.createElement("p");
            note.className = "medication-note";
            note.textContent = medicine.note;
            card.append(note);
        }

        const nextCard = Array.from(medicationList.children).find(
            (existingCard) => existingCard.dataset.time > medicine.time
        );
        medicationList.insertBefore(card, nextCard || null);
        updateMedicationCount();
        scheduleMedicationReminder(card, medicine);
        medicationStatus.textContent = "Jadwal harian ditambahkan. Pengingat hanya muncul saat halaman terbuka.";
        medicationStatus.hidden = false;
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
        card.remove();
        updateMedicationCount();
        medicationStatus.textContent = `Jadwal ${medicineName} dihapus.`;
        medicationStatus.hidden = false;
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

    const medicalForm = document.querySelector("#medical-form");
    const medicalFilesInput = document.querySelector("#medical-files");
    const medicalTypeInput = document.querySelector("#medical-type");
    const medicalNoteInput = document.querySelector("#medical-note");
    const medicalFileSummary = document.querySelector("#medical-file-summary");
    const medicalList = document.querySelector("#medical-list");
    const medicalEmpty = document.querySelector("#medical-empty");
    const medicalCount = document.querySelector("#medical-count");
    const medicalStatus = document.querySelector("#medical-status");
    const medicalSubmit = medicalForm.querySelector('button[type="submit"]');
    const allowedMedicalImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
    const maxMedicalFileSize = 5 * 1024 * 1024;
    const maxMedicalFiles = 5;

    const updateMedicalCount = () => {
        const count = medicalList.children.length;
        medicalCount.textContent = `${count} dokumen`;
        medicalEmpty.hidden = count > 0;
    };

    medicalFilesInput.addEventListener("change", () => {
        const files = Array.from(medicalFilesInput.files);
        medicalFilesInput.setCustomValidity("");
        medicalStatus.hidden = true;
        medicalStatus.textContent = "";
        medicalFileSummary.textContent = files.length
            ? `${files.length} foto dipilih${files.length === 1 ? `: ${files[0].name}` : "."}`
            : "";
    });

    medicalForm.addEventListener("input", () => {
        medicalStatus.hidden = true;
        medicalStatus.textContent = "";
    });

    const formatMedicalFileSize = (size) => {
        if (size < 1024 * 1024) {
            return `${Math.max(1, Math.round(size / 1024))} KB`;
        }
        return `${(size / (1024 * 1024)).toFixed(1)} MB`;
    };

    const createMedicalDocument = (file, details) => {
        const previewUrl = URL.createObjectURL(file);
        const card = document.createElement("article");
        card.className = "medical-document";
        card.dataset.previewUrl = previewUrl;

        const previewLink = document.createElement("a");
        previewLink.className = "medical-preview-link";
        previewLink.href = previewUrl;
        previewLink.target = "_blank";
        previewLink.rel = "noopener noreferrer";
        previewLink.setAttribute("aria-label", `Buka pratinjau ${file.name}`);

        const image = document.createElement("img");
        image.src = previewUrl;
        image.alt = `Pratinjau ${file.name}`;
        previewLink.append(image);

        const content = document.createElement("div");
        content.className = "medical-document-content";

        const top = document.createElement("div");
        top.className = "medical-document-top";
        const type = document.createElement("span");
        type.className = "medical-document-type";
        type.textContent = details.type;

        const removeButton = document.createElement("button");
        removeButton.className = "medical-delete";
        removeButton.type = "button";
        removeButton.dataset.removeDocument = "";
        removeButton.setAttribute("aria-label", `Hapus dokumen ${file.name}`);
        removeButton.textContent = "Hapus";
        top.append(type, removeButton);

        const title = document.createElement("h4");
        title.className = "medical-document-title";
        title.textContent = file.name;

        const metadata = document.createElement("p");
        metadata.className = "medical-document-meta";
        const fileSize = formatMedicalFileSize(file.size);
        const memberText = details.member ? ` · ${details.member}` : "";
        metadata.textContent = `${fileSize} · ${details.date}${memberText}`;

        content.append(top, title, metadata);
        if (details.note) {
            const note = document.createElement("p");
            note.className = "medical-document-note";
            note.textContent = details.note;
            content.append(note);
        }

        card.append(previewLink, content);
        return card;
    };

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
            note: medicalNoteInput.value.trim(),
            date: new Intl.DateTimeFormat("id-ID", {
                day: "numeric",
                month: "short",
                year: "numeric"
            }).format(new Date())
        };

        files.forEach((file) => {
            medicalList.prepend(createMedicalDocument(file, details));
        });
        updateMedicalCount();
        medicalStatus.textContent = `${files.length} foto ditambahkan ke arsip. File tidak dikirim ke server dan akan hilang saat halaman dimuat ulang.`;
        medicalStatus.hidden = false;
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
        const previewUrl = card.dataset.previewUrl;
        const fileName = card.querySelector(".medical-document-title").textContent;
        URL.revokeObjectURL(previewUrl);
        card.remove();
        updateMedicalCount();
        medicalStatus.textContent = `Dokumen ${fileName} dihapus.`;
        medicalStatus.hidden = false;
    });

    medicalSubmit.disabled = false;
})();