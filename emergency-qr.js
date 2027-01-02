(() => {
    "use strict";

    const form = document.querySelector("#emergency-qr-form");
    const nameInput = document.querySelector("#emergency-qr-name");
    const bloodInput = document.querySelector("#emergency-qr-blood");
    const contactInput = document.querySelector("#emergency-qr-contact");
    const allergiesInput = document.querySelector("#emergency-qr-allergies");
    const canvas = document.querySelector("#emergency-qr-canvas");
    const result = document.querySelector("#emergency-qr-result");
    const payloadPreview = document.querySelector("#emergency-qr-payload");
    const sizeLabel = document.querySelector("#emergency-qr-size");
    const status = document.querySelector("#emergency-qr-status");
    const downloadButton = document.querySelector("#emergency-qr-download");
    const qrCodeGenerator = window.qrcode;
    if (qrCodeGenerator) {
        qrCodeGenerator.stringToBytes = qrCodeGenerator.stringToBytesFuncs["UTF-8"];
    }

    if (!form) return;

    const clearQr = () => {
        result.hidden = true;
        canvas.width = 0;
        canvas.height = 0;
        payloadPreview.textContent = "";
        sizeLabel.textContent = "";
        downloadButton.disabled = true;
    };

    form.addEventListener("input", () => {
        const hadGeneratedQr = !result.hidden;
        clearQr();
        if (hadGeneratedQr) {
            status.textContent = "Data berubah. Buat ulang QR agar isinya sesuai.";
            status.hidden = false;
        } else {
            status.textContent = "";
            status.hidden = true;
        }
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        nameInput.setCustomValidity(nameInput.value.trim() ? "" : "Masukkan nama lengkap.");
        if (!form.reportValidity()) {
            return;
        }

        const cleanText = (value) => value.trim().replace(/\s+/g, " ");
        const details = [
            "PHC Emergency",
            `Nama: ${cleanText(nameInput.value)}`
        ];
        if (bloodInput.value) {
            details.push(`Darah: ${bloodInput.value}`);
        }
        if (cleanText(allergiesInput.value)) {
            details.push(`Alergi: ${cleanText(allergiesInput.value)}`);
        }
        if (cleanText(contactInput.value)) {
            details.push(`Kontak: ${cleanText(contactInput.value)}`);
        }
        const tokenBytes = new Uint8Array(32);
        crypto.getRandomValues(tokenBytes);
        const qrToken = Array.from(tokenBytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
        details.push(`Token: ${qrToken}`);
        const payload = details.join("\n");
        const byteLength = new TextEncoder().encode(payload).length;
        const qr = qrCodeGenerator(0, "L");
        qr.addData(payload, "Byte");

        try {
            qr.make();
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            if (errorMessage.startsWith("code length overflow.")) {
                status.textContent = "Informasi melebihi kapasitas maksimum QR. Ringkas informasi dan coba lagi.";
            } else {
                console.error("Gagal membuat emergency QR.", error);
                status.textContent = "QR gagal dibuat. Coba lagi atau gunakan browser lain.";
            }
            status.hidden = false;
            return;
        }

        const context = canvas.getContext("2d");
        if (!context) {
            status.textContent = "Browser ini tidak dapat menggambar QR. Coba browser lain.";
            status.hidden = false;
            return;
        }

        const quietZone = 4;
        const moduleScale = 8;
        const moduleCount = qr.getModuleCount();
        const canvasSize = (moduleCount + quietZone * 2) * moduleScale;
        canvas.width = canvasSize;
        canvas.height = canvasSize;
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
        try {
            const response = await fetch("api.php?action=create_emergency_qr", {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: cleanText(nameInput.value),
                    bloodType: bloodInput.value,
                    contact: cleanText(contactInput.value),
                    allergies: cleanText(allergiesInput.value),
                    qrToken
                })
            });
            const result = await response.json();
            if (!response.ok || result.success === false) {
                throw new Error(result.message || "QR tidak dapat disimpan.");
            }
        } catch (error) {
            clearQr();
            status.textContent = error instanceof Error ? error.message : "QR tidak dapat disimpan.";
            status.hidden = false;
            return;
        }
        canvas.setAttribute("aria-label", `Kode QR darurat untuk ${cleanText(nameInput.value)}`);
        payloadPreview.textContent = payload;
        sizeLabel.textContent = `${byteLength} byte · QR versi ${version}`;
        result.hidden = false;
        downloadButton.disabled = false;
        status.textContent = "QR dibuat dan tersimpan aman di akun keluarga.";
        status.hidden = false;
    });

    downloadButton.addEventListener("click", () => {
        const link = document.createElement("a");
        link.download = "phc-emergency-qr.png";
        link.href = canvas.toDataURL("image/png");
        document.body.append(link);
        link.click();
        link.remove();
    });
})();
