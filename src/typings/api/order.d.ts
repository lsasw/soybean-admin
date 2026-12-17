declare namespace Api {
  /**
   * namespace Order
   *
   * backend api module: "orders"
   */
  namespace Order {
    interface Record {
      order_id: number;
      order_number: string;
      created_at: string;
      preset_date: string;
      status: number;
      city_id: number;
      city_name: string;
      country_id: number;
      country_name: string;
      country_code: string;
      housing_name: string;
      house_name: string;
    }

    interface Page {
      source: string;
      items: Record[];
      has_more: boolean;
      next_cursor: string | null;
    }

    interface Query {
      order_number?: string;
      start_date?: string;
      end_date?: string;
      country?: string[];
      city?: string;
      housing_name?: string;
      house_name?: string;
      limit?: number;
      cursor?: string;
    }
  }
}
