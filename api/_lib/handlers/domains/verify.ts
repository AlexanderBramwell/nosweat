import type { VercelRequest, VercelResponse } from '@vercel/node';
import { supabase } from '../../supabase.js';
import { verifyAuth, assertMethod } from '../../auth.js';

function vercelDomainConfig(): { token: string; projectId: string } | null {
  const token = process.env.VERCEL_API_TOKEN?.trim();
  const projectId = process.env.VERCEL_PROJECT_ID?.trim();
  if (!token || !projectId) return null;
  return { token, projectId };
}

/**
 * Check domain verification status.
 * POST /api/domains/verify { gymId }
 * Requires auth.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req, res, 'POST')) return;

  try {
    const user = await verifyAuth(req, res);
    if (!user) return;

    const { gymId } = req.body;
    if (!gymId) {
      return res.status(400).json({ error: 'Missing gymId' });
    }

    // Get gym with domain
    const { data: gym, error: gymError } = await supabase
      .from('gyms')
      .select('id, owner_id, custom_domain, custom_domain_status')
      .eq('id', gymId)
      .single();

    if (gymError || !gym) {
      return res.status(404).json({ error: 'Gym not found' });
    }

    // Verify user owns this gym
    if (gym.owner_id !== user.id) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .eq('gym_id', gymId)
        .single();

      if (!profile || profile.role !== 'admin') {
        return res.status(403).json({ error: 'Only gym owners and admins can manage domains' });
      }
    }

    if (!gym.custom_domain) {
      return res.status(400).json({ error: 'No custom domain configured' });
    }

    const vercelConfig = vercelDomainConfig();
    if (!vercelConfig) {
      return res.status(503).json({ error: 'Vercel domain settings are not configured' });
    }

    // Check domain status with Vercel
    const vercelRes = await fetch(
      `https://api.vercel.com/v9/projects/${vercelConfig.projectId}/domains/${gym.custom_domain}`,
      {
        headers: {
          Authorization: `Bearer ${vercelConfig.token}`,
        },
      }
    );

    if (!vercelRes.ok) {
      return res.status(502).json({ error: 'Failed to check domain status' });
    }

    const vercelData = await vercelRes.json();
    const isVerified = vercelData.verified === true;
    const newStatus = isVerified ? 'verified' : (vercelData.verification ? 'pending' : 'failed');

    // Update gym status
    const updateData: Record<string, unknown> = {
      custom_domain_status: newStatus,
    };
    if (isVerified && gym.custom_domain_status !== 'verified') {
      updateData.custom_domain_verified_at = new Date().toISOString();
    }

    await supabase
      .from('gyms')
      .update(updateData)
      .eq('id', gymId);

    return res.status(200).json({
      domain: gym.custom_domain,
      status: newStatus,
      verified: isVerified,
      verification: vercelData.verification || [],
      misconfigured: vercelData.misconfigured || false,
    });
  } catch (err) {
    console.error('Domain verify error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
