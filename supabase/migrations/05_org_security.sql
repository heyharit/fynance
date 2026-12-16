-- 1. Add Passcode to Organizations
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS join_code TEXT;

-- Generate a random join code for existing organizations
UPDATE organizations SET join_code = upper(substr(md5(random()::text), 1, 6)) WHERE join_code IS NULL;

ALTER TABLE organizations ALTER COLUMN join_code SET NOT NULL;

-- 2. Create RPC for Owners to rotate the passcode
CREATE OR REPLACE FUNCTION rotate_join_code(p_org_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    new_code TEXT;
    user_role TEXT;
BEGIN
    SELECT role INTO user_role FROM organization_members WHERE organization_id = p_org_id AND user_id = auth.uid();
    IF user_role NOT IN ('OWNER', 'ADMIN') THEN
        RAISE EXCEPTION 'Only Admins can rotate the join code';
    END IF;

    new_code := upper(substr(md5(random()::text), 1, 6));
    UPDATE organizations SET join_code = new_code WHERE id = p_org_id;
    RETURN new_code;
END;
$$;

-- 3. Replace join_organization to require the passcode and use 'VIEWER' as default role
CREATE OR REPLACE FUNCTION join_organization(p_org_id UUID, p_join_code TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    -- Validate Passcode
    IF NOT EXISTS (SELECT 1 FROM organizations WHERE id = p_org_id AND join_code = p_join_code) THEN
        RAISE EXCEPTION 'Invalid Organization ID or Passcode.';
    END IF;

    -- Check if already a member
    IF EXISTS (SELECT 1 FROM organization_members WHERE organization_id = p_org_id AND user_id = auth.uid()) THEN
        RAISE EXCEPTION 'You are already a member of this organization.';
    END IF;

    -- Insert into members as VIEWER (Admins can upgrade them later)
    INSERT INTO organization_members (organization_id, user_id, role)
    VALUES (p_org_id, auth.uid(), 'VIEWER');
END;
$$;

-- 4. Update the create_organization RPC to generate a join_code and assign 'OWNER'
CREATE OR REPLACE FUNCTION create_organization(org_name TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    new_org_id UUID;
    new_join_code TEXT;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;
    
    new_join_code := upper(substr(md5(random()::text), 1, 6));

    INSERT INTO organizations (name, join_code)
    VALUES (org_name, new_join_code)
    RETURNING id INTO new_org_id;

    INSERT INTO organization_members (organization_id, user_id, role)
    VALUES (new_org_id, auth.uid(), 'OWNER');

    RETURN new_org_id;
END;
$$;

-- 5. RPC to update a member's role (Only OWNER/ADMIN can execute)
CREATE OR REPLACE FUNCTION update_member_role(p_org_id UUID, p_user_id UUID, p_new_role TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    executor_role TEXT;
BEGIN
    SELECT role INTO executor_role FROM organization_members WHERE organization_id = p_org_id AND user_id = auth.uid();
    
    IF executor_role NOT IN ('OWNER', 'ADMIN') THEN
        RAISE EXCEPTION 'Only Admins can change roles.';
    END IF;
    
    IF p_new_role NOT IN ('OWNER', 'ADMIN', 'ACCOUNTANT', 'VIEWER') THEN
        RAISE EXCEPTION 'Invalid role type.';
    END IF;

    UPDATE organization_members 
    SET role = p_new_role 
    WHERE organization_id = p_org_id AND user_id = p_user_id;
END;
$$;

-- 6. RPC to kick a member (Only OWNER/ADMIN can execute)
CREATE OR REPLACE FUNCTION remove_member(p_org_id UUID, p_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    executor_role TEXT;
BEGIN
    SELECT role INTO executor_role FROM organization_members WHERE organization_id = p_org_id AND user_id = auth.uid();
    
    IF executor_role NOT IN ('OWNER', 'ADMIN') THEN
        RAISE EXCEPTION 'Only Admins can remove members.';
    END IF;

    DELETE FROM organization_members 
    WHERE organization_id = p_org_id AND user_id = p_user_id;
END;
$$;
