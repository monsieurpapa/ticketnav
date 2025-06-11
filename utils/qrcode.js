// QR Code generation and handling utilities
const qrCodeUtils = {
    // Generate QR code as base64 image
    generateQRCode: async (data, options = {}) => {
        try {
            const defaultOptions = {
                width: 256,
                height: 256,
                margin: 2,
                color: {
                    dark: '#1e40af',
                    light: '#ffffff'
                }
            };
            
            const qrOptions = { ...defaultOptions, ...options };
            
            // Use the QRCode library that's loaded via CDN
            if (typeof QRCode !== 'undefined') {
                const canvas = document.createElement('canvas');
                await QRCode.toCanvas(canvas, data, qrOptions);
                return canvas.toDataURL();
            } else {
                throw new Error('QRCode library not loaded');
            }
        } catch (error) {
            console.error('QR code generation error:', error);
            throw new Error('Failed to generate QR code');
        }
    },

    // Generate QR code for ticket
    generateTicketQR: async (ticketData) => {
        try {
            const qrData = JSON.stringify({
                id: ticketData.id,
                reference: ticketData.booking_reference,
                passenger: ticketData.passenger_name,
                ship: ticketData.ship_name,
                route: `${ticketData.from_location} → ${ticketData.to_location}`,
                date: ticketData.departure_date,
                time: ticketData.departure_time,
                class: ticketData.ticket_class,
                price: ticketData.price,
                status: ticketData.booking_status,
                generated: new Date().toISOString()
            });

            return await qrCodeUtils.generateQRCode(qrData, {
                width: 300,
                height: 300,
                color: {
                    dark: '#1e40af',
                    light: '#ffffff'
                }
            });
        } catch (error) {
            console.error('Ticket QR generation error:', error);
            throw new Error('Failed to generate ticket QR code');
        }
    },

    // Download QR code as image
    downloadQRCode: (qrDataUrl, filename = 'ticket-qr-code.png') => {
        try {
            const link = document.createElement('a');
            link.download = filename;
            link.href = qrDataUrl;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (error) {
            console.error('QR download error:', error);
            throw new Error('Failed to download QR code');
        }
    },

    // Parse QR code data
    parseTicketQR: (qrData) => {
        try {
            const ticketInfo = JSON.parse(qrData);
            
            // Validate required fields
            const requiredFields = ['id', 'reference', 'passenger', 'ship', 'route', 'date', 'time', 'class'];
            const missingFields = requiredFields.filter(field => !ticketInfo[field]);
            
            if (missingFields.length > 0) {
                throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
            }
            
            return ticketInfo;
        } catch (error) {
            console.error('QR parsing error:', error);
            throw new Error('Invalid QR code format');
        }
    },

    // Validate ticket QR code
    validateTicketQR: (ticketInfo) => {
        try {
            const now = new Date();
            const departureDateTime = new Date(`${ticketInfo.date}T${ticketInfo.time}`);
            
            // Check if ticket is expired
            if (departureDateTime < now) {
                return {
                    valid: false,
                    reason: 'expired',
                    message: 'This ticket has expired'
                };
            }
            
            // Check if ticket is used
            if (ticketInfo.status === 'completed') {
                return {
                    valid: false,
                    reason: 'used',
                    message: 'This ticket has already been used'
                };
            }
            
            // Check if ticket is cancelled
            if (ticketInfo.status === 'cancelled') {
                return {
                    valid: false,
                    reason: 'cancelled',
                    message: 'This ticket has been cancelled'
                };
            }
            
            return {
                valid: true,
                message: 'Valid ticket for boarding'
            };
        } catch (error) {
            console.error('QR validation error:', error);
            return {
                valid: false,
                reason: 'error',
                message: 'Unable to validate ticket'
            };
        }
    },

    // Create printable ticket with QR code
    createPrintableTicket: async (ticketData, qrCodeDataUrl) => {
        try {
            const ticketHTML = `
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Bateau Mobile Ticket - ${ticketData.booking_reference}</title>
                    <style>
                        body {
                            font-family: Arial, sans-serif;
                            margin: 0;
                            padding: 20px;
                            background: #f5f5f5;
                        }
                        .ticket {
                            background: white;
                            border-radius: 10px;
                            padding: 30px;
                            max-width: 400px;
                            margin: 0 auto;
                            box-shadow: 0 4px 15px rgba(0,0,0,0.1);
                        }
                        .header {
                            text-align: center;
                            border-bottom: 2px solid #1e40af;
                            padding-bottom: 20px;
                            margin-bottom: 20px;
                        }
                        .header h1 {
                            color: #1e40af;
                            margin: 0;
                            font-size: 24px;
                        }
                        .header p {
                            color: #64748b;
                            margin: 5px 0 0 0;
                        }
                        .qr-section {
                            text-align: center;
                            margin: 20px 0;
                        }
                        .qr-code {
                            border: 2px solid #e2e8f0;
                            border-radius: 10px;
                            padding: 10px;
                            display: inline-block;
                        }
                        .details {
                            margin: 20px 0;
                        }
                        .detail-row {
                            display: flex;
                            justify-content: space-between;
                            margin: 10px 0;
                            padding: 5px 0;
                            border-bottom: 1px dotted #e2e8f0;
                        }
                        .detail-label {
                            font-weight: bold;
                            color: #374151;
                        }
                        .detail-value {
                            color: #1e40af;
                        }
                        .footer {
                            text-align: center;
                            margin-top: 30px;
                            padding-top: 20px;
                            border-top: 1px solid #e2e8f0;
                            color: #64748b;
                            font-size: 12px;
                        }
                        @media print {
                            body {
                                background: white;
                                padding: 0;
                            }
                            .ticket {
                                box-shadow: none;
                                border: 1px solid #ccc;
                            }
                        }
                    </style>
                </head>
                <body>
                    <div class="ticket">
                        <div class="header">
                            <h1>🚢 Bateau Mobile</h1>
                            <p>Lake Kivu Ferry Services</p>
                        </div>
                        
                        <div class="qr-section">
                            <div class="qr-code">
                                <img src="${qrCodeDataUrl}" alt="QR Code" width="200" height="200">
                            </div>
                            <p style="margin: 10px 0 0 0; font-size: 12px; color: #64748b;">
                                Show this QR code at boarding
                            </p>
                        </div>
                        
                        <div class="details">
                            <div class="detail-row">
                                <span class="detail-label">Booking Reference:</span>
                                <span class="detail-value">${ticketData.booking_reference}</span>
                            </div>
                            <div class="detail-row">
                                <span class="detail-label">Passenger:</span>
                                <span class="detail-value">${ticketData.passenger_name}</span>
                            </div>
                            <div class="detail-row">
                                <span class="detail-label">Route:</span>
                                <span class="detail-value">${ticketData.from_location} → ${ticketData.to_location}</span>
                            </div>
                            <div class="detail-row">
                                <span class="detail-label">Ship:</span>
                                <span class="detail-value">${ticketData.ship_name} (${ticketData.company_name})</span>
                            </div>
                            <div class="detail-row">
                                <span class="detail-label">Date:</span>
                                <span class="detail-value">${new Date(ticketData.departure_date).toLocaleDateString()}</span>
                            </div>
                            <div class="detail-row">
                                <span class="detail-label">Departure:</span>
                                <span class="detail-value">${ticketData.departure_time}</span>
                            </div>
                            ${ticketData.arrival_time ? `
                            <div class="detail-row">
                                <span class="detail-label">Arrival:</span>
                                <span class="detail-value">${ticketData.arrival_time}</span>
                            </div>
                            ` : ''}
                            <div class="detail-row">
                                <span class="detail-label">Class:</span>
                                <span class="detail-value">${ticketData.ticket_class.charAt(0).toUpperCase() + ticketData.ticket_class.slice(1)}</span>
                            </div>
                            <div class="detail-row">
                                <span class="detail-label">Price:</span>
                                <span class="detail-value">$${ticketData.price}</span>
                            </div>
                        </div>
                        
                        <div class="footer">
                            <p>Please arrive 30 minutes before departure</p>
                            <p>Valid ID required for boarding</p>
                            <p>Generated: ${new Date().toLocaleString()}</p>
                        </div>
                    </div>
                </body>
                </html>
            `;
            
            return ticketHTML;
        } catch (error) {
            console.error('Printable ticket creation error:', error);
            throw new Error('Failed to create printable ticket');
        }
    },

    // Open ticket in new window for printing
    printTicket: async (ticketData, qrCodeDataUrl) => {
        try {
            const ticketHTML = await qrCodeUtils.createPrintableTicket(ticketData, qrCodeDataUrl);
            const printWindow = window.open('', '_blank');
            
            if (printWindow) {
                printWindow.document.write(ticketHTML);
                printWindow.document.close();
                
                // Wait for images to load before printing
                printWindow.onload = () => {
                    setTimeout(() => {
                        printWindow.print();
                    }, 500);
                };
            } else {
                throw new Error('Popup blocked');
            }
        } catch (error) {
            console.error('Print ticket error:', error);
            throw new Error('Failed to print ticket');
        }
    }
};

// Make available globally
window.qrCodeUtils = qrCodeUtils;
