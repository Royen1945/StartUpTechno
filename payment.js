(() => {
    "use strict";

    const payButton = document.querySelector("#subscription-pay-button");
    const panel = document.querySelector("#payment-panel");
    const form = document.querySelector("#payment-form");
    const status = document.querySelector("#payment-status");
    const instructions = document.querySelector("#payment-instructions");
    const qrisPanel = document.querySelector("#payment-qris");
    const qrisCanvas = document.querySelector("#payment-qris-canvas");
    const qrisDownload = document.querySelector("#payment-qris-download");

    if (!payButton || !panel || !form || !status || !instructions) return;

    const showStatus = (message, isError = false) => {
        status.textContent = message;
        status.hidden = false;
        status.style.background = isError ? "#fdf3f0" : "var(--mint)";
        status.style.color = isError ? "#8a4a3a" : "var(--teal-dark)";
    };

    const drawQr = (text) => {
        const qrGenerator = window.qrcode;
        if (!qrGenerator || !qrisCanvas) return false;
        qrGenerator.stringToBytes = qrGenerator.stringToBytesFuncs["UTF-8"];
        const qr = qrGenerator(0, "M");
        qr.addData(text, "Byte");
        qr.make();

        const context = qrisCanvas.getContext("2d");
        if (!context) return false;
        const quietZone = 4;
        const moduleScale = 8;
        const moduleCount = qr.getModuleCount();
        const size = (moduleCount + quietZone * 2) * moduleScale;
        qrisCanvas.width = size;
        qrisCanvas.height = size;
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, size, size);
        context.fillStyle = "#173c38";
        for (let row = 0; row < moduleCount; row += 1) {
            for (let column = 0; column < moduleCount; column += 1) {
                if (qr.isDark(row, column)) {
                    context.fillRect(
                        (column + quietZone) * moduleScale,
                        (row + quietZone) * moduleScale,
                        moduleScale,
                        moduleScale
                    );
                }
            }
        }
        return true;
    };

    payButton.addEventListener("click", () => {
        panel.hidden = false;
        panel.scrollIntoView({ behavior: "smooth", block: "start" });
        panel.querySelector("input")?.focus();
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!form.reportValidity()) return;

        const method = form.elements.namedItem("paymentMethod").value;
        const submit = form.querySelector("button[type='submit']");
        submit.disabled = true;
        showStatus("Menyiapkan transaksi...");

        try {
            const response = await fetch("api.php?action=create_payment", {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ method })
            });
            const result = await response.json();
            if (!response.ok || result.success !== true) {
                throw new Error(result.message || "Transaksi gagal dibuat.");
            }

            instructions.replaceChildren();
            const heading = document.createElement("h4");
            heading.textContent = `Pembayaran ${method}`;
            const reference = document.createElement("p");
            reference.textContent = `Kode transaksi: ${result.reference}`;
            const instruction = document.createElement("p");
            instruction.textContent = result.instructions;
            const note = document.createElement("p");
            note.className = "payment-note";
            note.textContent = "Langganan aktif setelah pembayaran diverifikasi. Jangan membagikan bukti atau kode OTP kepada siapapun.";
            instructions.append(heading, reference, instruction, note);
            instructions.hidden = false;
            qrisPanel.hidden = method !== "QRIS";
            if (method === "QRIS") {
                const payload = result.qrisPayload || `PHC-TEST-QRIS|${result.reference}|${result.amount}`;
                const rendered = drawQr(payload);
                if (!rendered) {
                    showStatus("QRIS gagal digambar.", true);
                    return;
                }
                qrisCanvas.setAttribute("aria-label", `QRIS untuk transaksi ${result.reference}`);
            }
            showStatus("Transaksi berhasil dibuat dan menunggu verifikasi.");
        } catch (error) {
            showStatus(error instanceof Error ? error.message : "Transaksi gagal dibuat.", true);
        } finally {
            submit.disabled = false;
        }
    });

    qrisDownload?.addEventListener("click", () => {
        const link = document.createElement("a");
        link.download = "phc-qris.png";
        link.href = qrisCanvas.toDataURL("image/png");
        document.body.append(link);
        link.click();
        link.remove();
    });
})();
