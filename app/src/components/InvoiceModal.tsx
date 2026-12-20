import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { jsPDF } from 'jspdf';
import { useTheme } from '../ThemeContext';
import { Booking } from '../types';

interface Props {
  booking: Booking | null;
  onClose: () => void;
}

export function InvoiceModal({ booking, onClose }: Props) {
  const { colors } = useTheme();
  if (!booking) return null;

  const approvedParts = (booking.extraParts || []).filter((p) => p.status === 'approved');

  function handleDownloadPdf() {
    if (!booking) return;
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();

      // Header Banner
      doc.setFillColor(11, 59, 130); // Navy
      doc.rect(0, 0, pageW, 82, 'F');
      doc.setFillColor(249, 99, 2); // Orange accent strip
      doc.rect(0, 82, pageW, 6, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(20);
      doc.text('KAMM WALE', 40, 38);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text('Ghar ka har kaam, ek app mein', 40, 56);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('TAX INVOICE', pageW - 40, 38, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(`Invoice #${booking.code}`, pageW - 40, 56, { align: 'right' });
      doc.text(
        `Date: ${new Date(booking.createdAt).toLocaleDateString()}`,
        pageW - 40,
        70,
        { align: 'right' }
      );

      let y = 115;
      doc.setTextColor(17, 24, 39);

      // Customer & Partner Boxes
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(90, 100, 117);
      doc.text('BILLED TO (CUSTOMER)', 40, y);
      doc.text('SERVICE PARTNER', 310, y);
      y += 16;

      doc.setTextColor(17, 24, 39);
      doc.setFontSize(11);
      doc.text(`${booking.customerName} (${booking.customerPhone})`, 40, y);
      doc.text(booking.partnerName || 'Unassigned', 310, y);
      y += 15;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      const addrLines = doc.splitTextToSize(booking.address?.fullAddress || '', 240);
      doc.text(addrLines, 40, y);
      if (booking.assignedMemberName) {
        doc.text(`Assigned Worker: ${booking.assignedMemberName}`, 310, y);
      }
      doc.text(`Status: ${booking.status}`, 310, y + 14);
      y += Math.max(addrLines.length * 13, 30) + 18;

      // Table Header
      doc.setFillColor(244, 246, 250);
      doc.rect(40, y, pageW - 80, 24, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(11, 59, 130);
      doc.text('DESCRIPTION', 50, y + 16);
      doc.text('AMOUNT', pageW - 50, y + 16, { align: 'right' });
      y += 34;

      const addLineItem = (label: string, amountText: string, color: [number, number, number] = [17, 24, 39]) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10.5);
        doc.setTextColor(color[0], color[1], color[2]);
        doc.text(label, 50, y);
        doc.text(amountText, pageW - 50, y, { align: 'right' });
        doc.setDrawColor(226, 232, 240);
        doc.line(40, y + 8, pageW - 40, y + 8);
        y += 24;
      };

      addLineItem(booking.serviceName, `Rs. ${booking.basePrice}`);
      approvedParts.forEach((part) => {
        addLineItem(`+ ${part.name}`, `Rs. ${part.amount}`);
      });
      addLineItem(
        'Visiting / Convenience Fee',
        booking.visitingFee === 0 ? 'FREE (Plus)' : `Rs. ${booking.visitingFee}`
      );
      if (booking.discount > 0) {
        addLineItem(
          `Discount ${booking.couponCode ? `(${booking.couponCode})` : ''}`,
          `- Rs. ${booking.discount}`,
          [22, 163, 74]
        );
      }

      y += 6;
      doc.setFillColor(255, 241, 232);
      doc.rect(40, y, pageW - 80, 32, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(11, 59, 130);
      const payLabel = (booking.paymentMode || booking.preferredPaymentMode || 'PENDING').toUpperCase();
      doc.text(`TOTAL (${payLabel})`, 50, y + 20);
      doc.setTextColor(249, 99, 2);
      doc.text(`Rs. ${booking.totalAmount}`, pageW - 50, y + 20, { align: 'right' });
      y += 52;

      // Warranty Box
      doc.setFillColor(220, 252, 231);
      doc.rect(40, y, pageW - 80, 30, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(22, 163, 74);
      doc.text(
        `${booking.warrantyDays || 15}-Day Kamm Wale Re-work Warranty included on this invoice.`,
        52,
        y + 19
      );

      if (Platform.OS === 'web') {
        doc.save(`KammWale_Invoice_${booking.code}.pdf`);
      } else {
        Alert.alert(
          'Invoice Ready',
          `PDF generated for ${booking.code} (Total Rs. ${booking.totalAmount}). Open the Web portal to save the PDF directly.`
        );
      }
    } catch (e: any) {
      if (Platform.OS === 'web') window.alert(`PDF Error: ${e.message}`);
      else Alert.alert('PDF Error', e.message);
    }
  }

  return (
    <Modal visible={Boolean(booking)} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.header}>
            <View>
              <Text style={[styles.brand, { color: colors.navy }]}>KAMM WALE TAX INVOICE</Text>
              <Text style={[styles.code, { color: colors.textMuted }]}>Booking #{booking.code}</Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.cardAlt }]}
            >
              <Ionicons name="close" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body}>
            <View style={styles.section}>
              <Text style={[styles.label, { color: colors.textMuted }]}>Customer</Text>
              <Text style={[styles.val, { color: colors.text }]}>
                {booking.customerName} ({booking.customerPhone})
              </Text>
              <Text style={[styles.subVal, { color: colors.textMuted }]}>
                {booking.address?.fullAddress}
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={[styles.label, { color: colors.textMuted }]}>Assigned Partner</Text>
              <Text style={[styles.val, { color: colors.text }]}>
                {booking.partnerName || 'Unassigned'}
                {booking.assignedMemberName ? ` · Worker: ${booking.assignedMemberName}` : ''}
              </Text>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.row}>
              <Text style={[styles.item, { color: colors.text }]}>{booking.serviceName}</Text>
              <Text style={[styles.price, { color: colors.text }]}>₹{booking.basePrice}</Text>
            </View>

            {approvedParts.map((part) => (
              <View style={styles.row} key={part.id}>
                <Text style={[styles.item, { color: colors.text }]}>+ {part.name}</Text>
                <Text style={[styles.price, { color: colors.text }]}>₹{part.amount}</Text>
              </View>
            ))}

            <View style={styles.row}>
              <Text style={[styles.item, { color: colors.text }]}>Visiting / Convenience Fee</Text>
              <Text style={[styles.price, { color: colors.text }]}>
                {booking.visitingFee === 0 ? 'FREE (Plus)' : `₹${booking.visitingFee}`}
              </Text>
            </View>

            {booking.discount > 0 && (
              <View style={styles.row}>
                <Text style={[styles.item, { color: colors.success }]}>
                  Discount {booking.couponCode ? `(${booking.couponCode})` : ''}
                </Text>
                <Text style={[styles.price, { color: colors.success }]}>-₹{booking.discount}</Text>
              </View>
            )}

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.row}>
              <Text style={[styles.totalLabel, { color: colors.navy }]}>
                Total ({(booking.paymentMode || booking.preferredPaymentMode || 'PENDING').toUpperCase()})
              </Text>
              <Text style={[styles.totalPrice, { color: colors.orange }]}>₹{booking.totalAmount}</Text>
            </View>

            <View style={[styles.warrantyBox, { backgroundColor: colors.successBg }]}>
              <Ionicons name="shield-checkmark" size={18} color={colors.success} />
              <Text style={[styles.warrantyText, { color: colors.success }]}>
                {booking.warrantyDays || 15}-Day Kamm Wale Re-work Warranty covered on this invoice.
              </Text>
            </View>
          </ScrollView>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity
              style={[styles.downloadBtn, { backgroundColor: colors.orange }]}
              onPress={handleDownloadPdf}
            >
              <Ionicons name="download-outline" size={18} color="#fff" />
              <Text style={styles.doneBtnText}>Download PDF</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.doneBtn, { backgroundColor: colors.navy }]}
              onPress={onClose}
            >
              <Text style={styles.doneBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 16,
    padding: 18,
    maxHeight: '85%',
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  brand: { fontSize: 15, fontWeight: '800' },
  code: { fontSize: 12, marginTop: 2 },
  closeBtn: { padding: 6, borderRadius: 20 },
  body: { marginBottom: 14 },
  section: { marginBottom: 10 },
  label: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  val: { fontSize: 14, fontWeight: '700', marginTop: 2 },
  subVal: { fontSize: 12, marginTop: 1 },
  divider: { height: 1, marginVertical: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 4 },
  item: { fontSize: 13, flex: 1, paddingRight: 10 },
  price: { fontSize: 13, fontWeight: '600' },
  totalLabel: { fontSize: 15, fontWeight: '800' },
  totalPrice: { fontSize: 16, fontWeight: '800' },
  warrantyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    marginTop: 14,
  },
  warrantyText: { fontSize: 12, fontWeight: '600', flex: 1 },
  downloadBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
  },
  doneBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
});
