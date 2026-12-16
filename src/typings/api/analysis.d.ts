declare namespace Api {
  /**
   * namespace Analysis
   *
   * backend api module: "analysis"
   */
  namespace Analysis {
    type SuggestionKind = '错失的销售机会' | '房源推荐切入点' | '促成决策策略';

    type Stage =
      | '需求了解'
      | '房源推荐'
      | '对比决策'
      | '异议处理'
      | '选房'
      | '预订申请'
      | '合同支付'
      | '入住'
      | '售后服务';

    type PropertyRole = '初始咨询' | '顾问推荐' | '竞争房源' | '被拒绝' | '备选' | '最终成单';

    type ReviewStatus = 'pending' | 'approved';

    interface Evidence {
      chat_id: string;
      message_at: string;
      sequence: number;
      conversation_type: 'private' | 'group';
    }

    interface PropertyScope {
      city: string;
      housing_name: string;
      house_name?: string | null;
      room_number?: string | null;
      role: PropertyRole;
    }

    interface SuggestionBranch {
      when: string;
      then: string;
    }

    interface SuggestionContent {
      kind: SuggestionKind;
      title: string;
      stage: Stage;
      properties: PropertyScope[];
      customer_signal: string;
      current_state: string;
      suggested_action: string;
      suggested_reply: string;
      branches: SuggestionBranch[];
      stop_condition: string;
    }

    interface DraftSuggestion extends SuggestionContent {
      suggestion_id: string;
      evidence: Evidence[];
    }

    interface ReviewSuggestion extends DraftSuggestion {
      order_number: string;
      revision: number;
      status: ReviewStatus;
    }

    type PublishedSuggestion = SuggestionContent;

    interface SuggestionSearchFilters {
      kind?: SuggestionKind;
      city?: string;
      housing_name?: string;
      house_name?: string;
      room_number?: string;
      role?: PropertyRole;
      stage?: Stage;
      limit?: number;
    }

    interface SuggestionReviewSearchFilters extends SuggestionSearchFilters {
      status?: ReviewStatus;
    }

    interface SearchResult<T> {
      items: T[];
    }

    interface AnalysisFinding {
      kind: string;
      summary: string;
      properties: PropertyScope[];
      evidence: Evidence[];
    }

    interface AnalysisExperience {
      card_id: string;
      title: string;
      category: string;
      stage: Stage;
      properties: PropertyScope[];
      condition: string;
      action: string;
      reaction: string;
      lesson: string;
      stop_condition: string;
      suggested_reply: string;
      evidence: Evidence[];
      grade: string | null;
      grade_reason: string | null;
      confidence: string | null;
      tags: string[];
      outcome: string | null;
    }

    interface OrderAnalysisDocument {
      skill_version: string;
      coverage: string;
      report: string;
      experiences: AnalysisExperience[];
      findings: AnalysisFinding[];
      suggestions: DraftSuggestion[];
    }

    interface OrderAnalysisDetail {
      revision: number;
      created_at: string;
      stale: boolean;
      analysis: OrderAnalysisDocument | null;
      approved?: string[];
      approved_suggestions?: string[];
    }

    interface SuggestionReviewPayload {
      revision: number;
      approved: string[];
    }

    interface SuggestionReviewResult {
      revision: number;
      approved: string[];
    }
  }
}
