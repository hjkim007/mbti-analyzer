import Link from "next/link";
import LegalDocument, {
  Section,
  List,
  Bullets,
  Table,
} from "@/components/LegalDocument";
import {
  BUSINESS_INFO,
  PRODUCT_INFO,
  getPublicAddress,
} from "@/lib/business-info";

export default function RefundPage() {
  return (
    <LegalDocument
      title="환불 및 취소 규정"
      currentHref="/refund"
      effectiveDate="2026년 12월 10일"
      summary={`이 규정은 ${BUSINESS_INFO.companyName}(이하 "회사")가 ${BUSINESS_INFO.serviceName}(이하 "서비스")에서 판매하는 유료 분석 상품의 결제 취소와 환불 기준을 정합니다. 결제 전에 아래 내용을 확인해 주세요.`}
    >
      <Section title="1. 적용 범위">
        <p>
          이 규정은 서비스의 유료 상품(프리미엄 리포트) 결제에 적용됩니다.
          무료로 제공되는 \u2018빠른 추정\u2019 기능에는 적용되지 않습니다.
        </p>
      </Section>

      <Section title="2. 상품 정보">
        <Table
          head={["상품명", "내용", "가격", "제공 방식"]}
          rows={[
            [
              PRODUCT_INFO.orderName,
              "관계·행동 문항·관찰 메모를 반영한 MBTI 심층 분석 결과 1회",
              `${PRODUCT_INFO.price.toLocaleString()}원 (부가가치세 포함)`,
              "결제 후 즉시 생성되어 화면에 표시되는 디지털 콘텐츠",
            ],
          ]}
        />
        <p>
          서비스에는 기기당 3회의 무료 분석이 제공되므로, 이용자는 결제 전에
          서비스의 동작과 결과의 형태를 미리 확인할 수 있습니다.
        </p>
      </Section>

      <Section title="3. 청약철회 기간">
        <p>
          이용자는 결제일로부터 7일 이내에 청약철회를 요청할 수 있습니다. 다만
          「전자상거래 등에서의 소비자보호에 관한 법률」 제17조 제2항 및
          「콘텐츠이용자보호지침」에 따라, 디지털 콘텐츠의 제공이 시작된
          경우에는 청약철회가 제한될 수 있습니다. 회사는 아래 제4항의 기준에 따라
          환불 여부를 정합니다.
        </p>
      </Section>

      <Section title="4. 환불 기준">
        <Table
          head={["상황", "처리 기준"]}
          rows={[
            [
              "결제 후 분석이 시작되기 전에 취소를 요청한 경우",
              "전액 환불",
            ],
            [
              "분석이 시작되었으나 결과가 생성·표시되지 않은 경우 (분석 오류·시간 초과·서버 장애)",
              "전액 환불 또는 동일 상품 무료 재제공 (이용자 선택)",
            ],
            [
              "결제 금액과 실제 청구 금액이 다른 경우",
              "차액 환불",
            ],
            [
              "동일 결제가 중복 청구된 경우",
              "중복 결제분 전액 환불",
            ],
            [
              "무료 이용 횟수가 남아 있는 상태에서 유료 결제가 이루어진 경우",
              "전액 환불 (이용자가 원하는 경우 유료 분석으로 전환)",
            ],
            [
              "결과 화면이 표시된 후 단순 변심",
              "환불 불가 (디지털 콘텐츠 제공 개시) — 제5항의 하자·오류가 있는 경우는 제외",
            ],
            [
              "결과에 중대한 하자가 있어 열람하거나 이용할 수 없는 경우",
              "전액 환불 또는 재제공",
            ],
          ]}
        />
      </Section>

      <Section title="5. 환불이 제한되는 경우">
        <Bullets
          items={[
            "분석 결과 화면이 표시된 이후의 단순 변심, 또는 결과가 기대와 다르다는 이유 (분석 결과는 인공지능의 추정값이며, 회사는 정확성을 보증하지 않습니다. 이용약관 제10조)",
            "이용자가 업로드한 자료의 오류·부적합으로 분석이 부정확해진 경우",
            "이용자가 이용약관상 의무를 위반하여 서비스 이용이 제한된 경우",
          ]}
        />
      </Section>

      <Section title="6. 환불 신청 방법 및 절차">
        <List
          items={[
            `고객센터 이메일(${BUSINESS_INFO.email}) 또는 전화(${BUSINESS_INFO.phone})로 결제 일시, 결제 금액, 결제 고유번호(또는 결제 화면 캡처), 환불 사유를 알려 주세요.`,
            "회사는 접수일로부터 3영업일 이내에 환불 가능 여부를 확인하여 회신합니다.",
            "환불이 승인되면 카드 결제 취소로 처리하며, 카드사 정책에 따라 3~7영업일(최대 10영업일) 후 승인 취소가 반영됩니다. 카드사의 사정에 따라 기간이 더 걸릴 수 있습니다.",
            "회사는 환불 사유 확인을 위해 결제 내역 등 추가 자료를 요청할 수 있습니다.",
          ]}
        />
      </Section>

      <Section title="7. 시스템 오류·서비스 장애 시 처리">
        <Bullets
          items={[
            "인공지능 분석 서버의 과부하·오류로 결과가 생성되지 않은 경우: 동일 상품을 무료로 다시 제공하며, 이용자가 재제공을 원하지 않으면 전액 환불합니다.",
            "회사의 귀책 사유로 유료 서비스가 제공되지 못한 경우: 전액 환불합니다.",
            "이용자의 네트워크·기기 문제로 결과를 확인하지 못한 경우: 회사는 결제 기록과 분석 완료 여부를 확인하여 결과를 확인할 수 있는 방법을 안내합니다. 그 방법으로도 확인이 불가능한 경우에는 전액 환불합니다.",
          ]}
        />
      </Section>

      <Section title="8. 과오금 및 이중 결제">
        <p>
          회사의 귀책으로 과오금이 발생하거나 동일 결제가 중복 청구된 경우, 회사는
          해당 금액을 확인한 뒤 전액 환불합니다. 이용자는 위 제6항의 방법으로
          알려 주시기 바랍니다.
        </p>
      </Section>

      <Section title="9. 분쟁 해결">
        <p>
          환불과 관련하여 분쟁이 발생한 경우 회사와 이용자는 상호 협의하여
          해결합니다. 협의가 이루어지지 않은 경우 「전자상거래 등에서의
          소비자보호에 관한 법률」에 따른 소비자분쟁조정위원회(1372,
          www.ecrm.go.kr) 등에 조정을 신청할 수 있습니다.
        </p>
      </Section>

      <Section title="10. 규정의 변경">
        <p>
          이 규정은 2026년 12월 10일부터 시행됩니다. 변경 시 시행 7일 전부터
          서비스 화면을 통해 공지하며, 변경 전에 결제한 건에는 결제 당시의
          규정을 적용합니다.
        </p>
        <p className="mt-3 text-[12px] text-[#9a8770]">
          {BUSINESS_INFO.companyName} · 대표 {BUSINESS_INFO.representative} ·{" "}
          {getPublicAddress()}
          <br />
          고객센터 {BUSINESS_INFO.phone} · {BUSINESS_INFO.email}
        </p>
        <p className="mt-1 text-[12px] text-[#9a8770]">
          서비스 이용 조건은{" "}
          <Link
            href="/terms"
            className="font-semibold text-[#c2650a] underline underline-offset-2"
          >
            이용약관
          </Link>
          , 개인정보 처리에 관한 사항은{" "}
          <Link
            href="/privacy"
            className="font-semibold text-[#c2650a] underline underline-offset-2"
          >
            개인정보처리방침
          </Link>
          에서 확인할 수 있습니다.
        </p>
      </Section>
    </LegalDocument>
  );
}
