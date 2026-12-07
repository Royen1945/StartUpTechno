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
    const versions = [
        { dataCodewords: 19, errorCodewords: 7 },
        { dataCodewords: 34, errorCodewords: 10 },
        { dataCodewords: 55, errorCodewords: 15 },
        { dataCodewords: 80, errorCodewords: 20 },
        { dataCodewords: 108, errorCodewords: 26 }
    ];

    const multiplyGalois = (left, right) => {
        let product = 0;
        for (let bit = 0; bit < 8; bit += 1) {
            if (right & 1) {
                product ^= left;
            }
            const highBit = left & 0x80;
            left = (left << 1) & 0xff;
            if (highBit) {
                left ^= 0x1d;
            }
            right >>>= 1;
        }
        return product;
    };

    const createReedSolomonGenerator = (degree) => {
        let coefficients = [1];
        let root = 1;

        for (let index = 0; index < degree; index += 1) {
            const nextCoefficients = new Array(coefficients.length + 1).fill(0);
            coefficients.forEach((coefficient, coefficientIndex) => {
                nextCoefficients[coefficientIndex] ^= coefficient;
                nextCoefficients[coefficientIndex + 1] ^= multiplyGalois(coefficient, root);
            });
            coefficients = nextCoefficients;
            root = multiplyGalois(root, 2);
        }
        return coefficients;
    };

    const createQrMatrix = (text) => {
        const bytes = Array.from(new TextEncoder().encode(text));
        const requiredBits = 24 + bytes.length * 8;
        const versionIndex = versions.findIndex(
            (version) => requiredBits <= version.dataCodewords * 8
        );
        if (versionIndex === -1) {
            throw new RangeError("Informasi terlalu panjang untuk QR darurat.");
        }

        const version = versionIndex + 1;
        const { dataCodewords, errorCodewords } = versions[versionIndex];
        const bits = [];
        const appendBits = (value, length) => {
            for (let bit = length - 1; bit >= 0; bit -= 1) {
                bits.push(((value >>> bit) & 1) !== 0);
            }
        };

        appendBits(0b0111, 4);
        appendBits(26, 8);
        appendBits(0b0100, 4);
        appendBits(bytes.length, 8);
        bytes.forEach((byte) => appendBits(byte, 8));
        for (let index = 0; index < Math.min(4, dataCodewords * 8 - bits.length); index += 1) {
            bits.push(false);
        }
        while (bits.length % 8 !== 0) {
            bits.push(false);
        }

        const data = [];
        for (let index = 0; index < bits.length; index += 8) {
            let byte = 0;
            for (let bit = 0; bit < 8; bit += 1) {
                byte = (byte << 1) | Number(bits[index + bit]);
            }
            data.push(byte);
        }
        for (let pad = 0; data.length < dataCodewords; pad += 1) {
            data.push(pad % 2 === 0 ? 0xec : 0x11);
        }

        const generator = createReedSolomonGenerator(errorCodewords);
        const remainder = data.concat(new Array(errorCodewords).fill(0));
        for (let index = 0; index < data.length; index += 1) {
            const factor = remainder[index];
            for (let coefficient = 0; coefficient < generator.length; coefficient += 1) {
                remainder[index + coefficient] ^= multiplyGalois(generator[coefficient], factor);
            }
        }
        const codewords = data.concat(remainder.slice(data.length));
        const size = version * 4 + 17;
        const modules = Array.from({ length: size }, () => new Array(size).fill(false));
        const functionModules = Array.from({ length: size }, () => new Array(size).fill(false));
        const setFunctionModule = (x, y, isDark) => {
            if (x >= 0 && x < size && y >= 0 && y < size) {
                modules[y][x] = isDark;
                functionModules[y][x] = true;
            }
        };

        const drawFinderPattern = (centerX, centerY) => {
            for (let y = -1; y <= 7; y += 1) {
                for (let x = -1; x <= 7; x += 1) {
                    const inside = x >= 0 && x <= 6 && y >= 0 && y <= 6;
                    const isDark = inside && (
                        x === 0 || x === 6 || y === 0 || y === 6 ||
                        (x >= 2 && x <= 4 && y >= 2 && y <= 4)
                    );
                    setFunctionModule(centerX + x, centerY + y, isDark);
                }
            }
        };

        drawFinderPattern(0, 0);
        drawFinderPattern(size - 7, 0);
        drawFinderPattern(0, size - 7);

        for (let coordinate = 8; coordinate < size - 8; coordinate += 1) {
            setFunctionModule(coordinate, 6, coordinate % 2 === 0);
            setFunctionModule(6, coordinate, coordinate % 2 === 0);
        }

        if (version > 1) {
            const center = size - 7;
            for (let y = -2; y <= 2; y += 1) {
                for (let x = -2; x <= 2; x += 1) {
                    setFunctionModule(center + x, center + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
                }
            }
        }

        const drawFormatInformation = (matrix, mask) => {
            const setFormatModule = (x, y, isDark) => {
                matrix[y][x] = isDark;
                functionModules[y][x] = true;
            };
            const formatData = (1 << 3) | mask;
            let remainderValue = formatData << 10;
            for (let bit = 14; bit >= 10; bit -= 1) {
                if (((remainderValue >>> bit) & 1) !== 0) {
                    remainderValue ^= 0x537 << (bit - 10);
                }
            }
            const formatBits = ((formatData << 10) | remainderValue) ^ 0x5412;

            for (let bit = 0; bit <= 14; bit += 1) {
                const isDark = ((formatBits >>> bit) & 1) !== 0;
                if (bit < 6) {
                    setFormatModule(8, bit, isDark);
                } else if (bit < 8) {
                    setFormatModule(8, bit + 1, isDark);
                } else {
                    setFormatModule(8, size - 15 + bit, isDark);
                }

                if (bit < 8) {
                    setFormatModule(size - bit - 1, 8, isDark);
                } else if (bit === 8) {
                    setFormatModule(7, 8, isDark);
                } else {
                    setFormatModule(14 - bit, 8, isDark);
                }
            }
            setFormatModule(8, size - 8, true);
        };

        drawFormatInformation(modules, 0);
        let bitIndex = 0;
        let upward = true;
        for (let right = size - 1; right >= 1; right -= 2) {
            if (right === 6) {
                right = 5;
            }
            for (let vertical = 0; vertical < size; vertical += 1) {
                const y = upward ? size - 1 - vertical : vertical;
                for (let columnOffset = 0; columnOffset < 2; columnOffset += 1) {
                    const x = right - columnOffset;
                    if (functionModules[y][x]) {
                        continue;
                    }
                    const codewordBit = bitIndex < codewords.length * 8
                        ? ((codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) !== 0
                        : false;
                    modules[y][x] = codewordBit;
                    bitIndex += 1;
                }
            }
            upward = !upward;
        }

        const isMasked = (mask, x, y) => {
            switch (mask) {
                case 0: return (x + y) % 2 === 0;
                case 1: return y % 2 === 0;
                case 2: return x % 3 === 0;
                case 3: return (x + y) % 3 === 0;
                case 4: return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
                case 5: return (x * y) % 2 + (x * y) % 3 === 0;
                case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0;
                default: return ((x + y) % 2 + (x * y) % 3) % 2 === 0;
            }
        };

        const calculatePenalty = (matrix) => {
            let penalty = 0;
            const lines = matrix.concat(
                Array.from({ length: size }, (_, x) => matrix.map((row) => row[x]))
            );

            lines.forEach((line) => {
                let runColor = line[0];
                let runLength = 1;
                for (let index = 1; index <= line.length; index += 1) {
                    if (index < line.length && line[index] === runColor) {
                        runLength += 1;
                    } else {
                        if (runLength >= 5) {
                            penalty += 3 + runLength - 5;
                        }
                        runColor = line[index];
                        runLength = 1;
                    }
                }

                for (let start = 0; start <= line.length - 7; start += 1) {
                    if (
                        line[start] && !line[start + 1] && line[start + 2] &&
                        line[start + 3] && line[start + 4] && !line[start + 5] &&
                        line[start + 6]
                    ) {
                        const hasQuietBefore = start >= 4 && line.slice(start - 4, start).every((module) => !module);
                        const hasQuietAfter = start + 11 <= line.length &&
                            line.slice(start + 7, start + 11).every((module) => !module);
                        if (hasQuietBefore) penalty += 40;
                        if (hasQuietAfter) penalty += 40;
                    }
                }
            });

            for (let y = 0; y < size - 1; y += 1) {
                for (let x = 0; x < size - 1; x += 1) {
                    const color = matrix[y][x];
                    if (
                        matrix[y][x + 1] === color &&
                        matrix[y + 1][x] === color &&
                        matrix[y + 1][x + 1] === color
                    ) {
                        penalty += 3;
                    }
                }
            }

            const darkModules = matrix.reduce(
                (total, row) => total + row.filter(Boolean).length,
                0
            );
            penalty += Math.floor(Math.abs(darkModules / (size * size) - 0.5) * 20) * 10;
            return penalty;
        };

        let bestMatrix = null;
        let bestPenalty = Infinity;
        for (let mask = 0; mask < 8; mask += 1) {
            const candidate = modules.map((row) => row.slice());
            for (let y = 0; y < size; y += 1) {
                for (let x = 0; x < size; x += 1) {
                    if (!functionModules[y][x] && isMasked(mask, x, y)) {
                        candidate[y][x] = !candidate[y][x];
                    }
                }
            }
            drawFormatInformation(candidate, mask);
            const penalty = calculatePenalty(candidate);
            if (penalty < bestPenalty) {
                bestPenalty = penalty;
                bestMatrix = candidate;
            }
        }

        return { modules: bestMatrix, version, byteLength: bytes.length };
    };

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

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        nameInput.setCustomValidity(nameInput.value.trim() ? "" : "Masukkan nama lengkap.");
        if (!form.reportValidity()) {
            return;
        }

        const cleanText = (value) => value.trim().replace(/\s+/g, " ");
        const details = [
            "RuangRaga Emergency",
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
        const payload = details.join("\n");
        const byteLength = new TextEncoder().encode(payload).length;
        if (byteLength > 105) {
            status.textContent = `Informasi QR terlalu panjang (${byteLength} byte). Ringkas data agar maksimal 105 byte.`;
            status.hidden = false;
            return;
        }

        const qr = createQrMatrix(payload);
        const context = canvas.getContext("2d");
        if (!context) {
            status.textContent = "Browser ini tidak dapat menggambar QR. Coba browser lain.";
            status.hidden = false;
            return;
        }

        const quietZone = 4;
        const moduleScale = 8;
        const canvasSize = (qr.modules.length + quietZone * 2) * moduleScale;
        canvas.width = canvasSize;
        canvas.height = canvasSize;
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvasSize, canvasSize);
        context.fillStyle = "#173c38";
        qr.modules.forEach((row, y) => {
            row.forEach((isDark, x) => {
                if (isDark) {
                    context.fillRect(
                        (x + quietZone) * moduleScale,
                        (y + quietZone) * moduleScale,
                        moduleScale,
                        moduleScale
                    );
                }
            });
        });

        canvas.setAttribute("aria-label", `Kode QR darurat untuk ${cleanText(nameInput.value)}`);
        payloadPreview.textContent = payload;
        sizeLabel.textContent = `${byteLength} byte · QR versi ${qr.version}`;
        result.hidden = false;
        downloadButton.disabled = false;
        status.textContent = "QR dibuat di perangkat ini saja. Pastikan informasi sudah benar sebelum membagikannya.";
        status.hidden = false;
    });

    downloadButton.addEventListener("click", () => {
        const link = document.createElement("a");
        link.download = "ruangraga-emergency-qr.png";
        link.href = canvas.toDataURL("image/png");
        document.body.append(link);
        link.click();
        link.remove();
    });
})();
