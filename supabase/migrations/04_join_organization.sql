-- Add function to join an existing organization using its ID as an invite code
CREATE OR REPLACE FUNCTION join_organization(p_org_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    -- Check if org exists
    IF NOT EXISTS (SELECT 1 FROM organizations WHERE id = p_org_id) THEN
        RAISE EXCEPTION 'Organization not found. Invalid ID.';
    END IF;

    -- Check if already a member
    IF EXISTS (SELECT 1 FROM organization_members WHERE organization_id = p_org_id AND user_id = auth.uid()) THEN
        RAISE EXCEPTION 'You are already a member of this organization.';
    END IF;

    -- Insert into members
    INSERT INTO organization_members (organization_id, user_id, role)
    VALUES (p_org_id, auth.uid(), 'MEMBER');
END;
$$;
