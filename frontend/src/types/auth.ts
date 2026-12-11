export type UserRole = 'admin' | 'administration' | 'commercial' | 'kitireceveur' | 'shop_manager' | 'technician';

export interface AuthUser {
  _id: string;
  nom?: string;
  prenom?: string;
  postNom?: string;
  identifier?: string;
  role: UserRole;
  zone?: string;
  shopId?: string | null;
  mustChangePassword?: boolean;
}
