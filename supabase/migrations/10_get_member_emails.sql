-- Function to get members with their emails (since auth.users is inaccessible to normal clients)
CREATE OR REPLACE FUNCTION get_organization_members_with_email(p_org_id UUID)
RETURNS TABLE (
    user_id UUID,
    role TEXT,
    email TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Verify the caller has access to this organization
    IF NOT EXISTS (
        SELECT 1 FROM organization_members 
        WHERE organization_id = p_org_id AND organization_members.user_id = auth.uid()
    ) THEN
        RAISE EXCEPTION 'Access denied';
    END IF;

    RETURN QUERY
    SELECT 
        om.user_id,
        om.role,
        au.email::TEXT
    FROM organization_members om
    JOIN auth.users au ON om.user_id = au.id
    WHERE om.organization_id = p_org_id;
END;
$$;
