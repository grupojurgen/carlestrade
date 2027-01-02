import type { BankMt103Message } from '../../data/schemas/bank';
import { esc } from '../escape';
import {
  RowTracker,
  wrapA4Sheet,
  type PaperRenderInput,
} from './model';

function renderSingleMt103Block(msg: BankMt103Message, index: number): string {
  const sender = msg.senderBic ?? 'ANDSPEPLXXXX (BANCO COMERCIAL ANDINO SIMULADO · LIMA)';
  const receiver = msg.receiverBic ?? 'EHCBCN2NXXXX (EAST HARBOR COMMERCIAL BANK · CHINA)';
  return `
    <div class="mt103-block">
      <div class="mt103-head">
        <span>SWIFT FIN 103 · SINGLE CUSTOMER CREDIT TRANSFER · MSG #${index + 1}</span>
        <span>STATUS: ACK / SETTLED</span>
      </div>
{1:F01${esc(sender.slice(0, 12))}0000000000}{2:I103${esc(receiver.slice(0, 12))}N}{4:
:20:${esc(msg.ref20)}
:23B:${esc(msg.op23B)}
:32A:${esc(msg.val32A)}
:50K:${esc(msg.ord50K)}
:59:${esc(msg.ben59)}
:70:${esc(msg.rem70)}
:71A:${esc(msg.chg71A)}
-}
    </div>
  `;
}

export function renderMt103Paper(input: PaperRenderInput): string {
  const p = input.paper ?? {};
  const tracker = new RowTracker(input);

  const messages: BankMt103Message[] =
    p.mt103Messages && p.mt103Messages.length > 0
      ? p.mt103Messages
      : [
          {
            ref20: p.number ?? `TRF-26-${input.caseId}01`,
            op23B: 'CRED',
            val32A: `${(p.date ?? '261202').replace(/\D/g, '').slice(0, 6) || '261202'}USD0,00`,
            ord50K: `/${input.caseId}0019820\n${input.client.toUpperCase()}\nLIMA - PERU`,
            ben59: `/88014429019\n${(p.counterparty ?? 'OVERSEAS SUPPLIER CO. LTD.').toUpperCase()}`,
            rem70: p.noise?.rem70 ?? `REF CASE ORD-${input.caseId}`,
            chg71A: 'OUR',
          },
        ];

  const bodyHtml = `
    <header class="inv-head-v3">
      <div>
        <div class="inv-co">BANCO COMERCIAL ANDINO S.A. · COMEX</div>
        <div class="mono">Mesa de Transferencias Exterior · swift-ops@banco-andino.example</div>
      </div>
      <div style="text-align:right">
        <b class="mono" style="font-size:13px">SWIFT FIN MT103</b>
        <div class="mono">MESSAGES: ${messages.length}</div>
      </div>
    </header>

    ${messages.map((m, idx) => renderSingleMt103Block(m, idx)).join('')}

    ${tracker.flushRemaining('EXTRACTED WIRE FIELDS')}
  `;

  return wrapA4Sheet({
    ariaLabel: input.title,
    docRef: `ORD-${input.caseId} · SWIFT MT103 (${messages.length})`,
    bodyHtml,
    stampText: p.stamps?.[0] ?? 'SWIFT FIN COPY',
    autoHeight: messages.length > 1,
  });
}
