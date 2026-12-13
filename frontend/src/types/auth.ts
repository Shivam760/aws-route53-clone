export type PrincipalType = "IAM_USER" | "ROOT";

export interface User {
  id: string;
  username: string;
  email: string;
  display_name: string;
  principal_type: PrincipalType;
  arn: string;
  role_label: string;
}

export interface AwsAccount {
  id: string;
  account_alias: string;
  organization_id: string;
  billing_plan: string;
}

export interface MockVpc {
  id: string;
  region: string;
  name: string;
  cidr_block: string;
}

export interface LoginPayload {
  principal_type: PrincipalType;
  account_identifier?: string;
  username_or_email: string;
  password: string;
}

export interface AuthSessionResponse {
  user: User;
  account: AwsAccount;
  access_token: string;
  expires_at: string;
}

export interface MeResponse {
  user: User;
  account: AwsAccount;
  available_vpcs: MockVpc[];
}
